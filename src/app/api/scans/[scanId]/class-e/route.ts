import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { evidenceItems, scans } from "@/db/schema";
import { SUPPORTED_PLATFORMS } from "@/lib/capabilities/markets";
import { scrubPiiDeterministic } from "@/lib/engine/evaluateBatch";
import {
  logSecurityAuditEvent,
  resolveWorkspaceSession,
  sanitizePublicError,
  verifyScanAccess,
} from "@/lib/security/session";

const AddClassESchema = z.object({
  excerpt: z.string().trim().min(10).max(400),
  themeSlug: z.string().trim().max(80).optional(),
  platform: z.enum(SUPPORTED_PLATFORMS).default("Web / SaaS"),
});

/**
 * POST /api/scans/[scanId]/class-e
 * Logs an internal hypothesis (Class E) while strictly enforcing the Phase 1 <= 10% cap.
 * Class E carries zero market validation weight until paired with Class A–D evidence.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ scanId: string }> }
) {
  try {
    const { scanId } = await context.params;
    const session = await resolveWorkspaceSession(request);
    const body = await request.json().catch(() => ({}));
    const parsed = AddClassESchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid Class E hypothesis payload", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const db = await getDb();
    const [scan] = await db.select().from(scans).where(eq(scans.id, scanId)).limit(1);
    if (!scan) {
      return NextResponse.json({ error: "Scan not found" }, { status: 404 });
    }

    const access = await verifyScanAccess({
      db,
      scan,
      session,
      requireWrite: true,
    });
    if (!access.allowed) {
      return NextResponse.json(
        { error: access.reason || "Forbidden: cannot add hypotheses to this scan" },
        { status: 403 }
      );
    }

    const existing = await db
      .select()
      .from(evidenceItems)
      .where(eq(evidenceItems.scanId, scanId));

    const currentClassE = existing.filter((i) => i.evidenceClass === "E").length;
    const maxAllowedClassE = Math.max(1, Math.floor((existing.length + 1) * 0.1));
    if (currentClassE + 1 > maxAllowedClassE) {
      return NextResponse.json(
        {
          error: `Class E cap exceeded: Maximum ${maxAllowedClassE} internal hypotheses allowed (<= 10% of ${existing.length} evidence items).`,
        },
        { status: 400 }
      );
    }

    const scrubbed = scrubPiiDeterministic(parsed.data.excerpt.trim());
    const nextNum = existing.length + 1;
    const nowIso = new Date().toISOString();
    const newItem = {
      id: `${scanId}_e_${crypto.randomUUID().slice(0, 6)}`,
      scanId,
      evidenceCode: `EVD-${String(nextNum).padStart(3, "0")}`,
      platform: parsed.data.platform,
      evidenceClass: "E" as const,
      themeSlug:
        parsed.data.themeSlug?.trim() || `${scan.countryCode.toLowerCase()}-internal-hypothesis`,
      sourceTitle: "User-Entered Internal Hypothesis (Class E)",
      sourceUrl: "internal://hypothesis-log",
      domainHost: "internal.hypothesis",
      publishedDate: nowIso.slice(0, 10),
      retrievedAt: nowIso,
      sourceType: "user_assumption" as const,
      verificationStatus: "internal_hypothesis",
      nativeExcerpt: `[Class E Internal Hypothesis] ${scrubbed}`,
      englishTranslation: `[Class E Internal Hypothesis] ${scrubbed}`,
      hasHardForcingEvent: false,
    };

    await db.insert(evidenceItems).values(newItem);
    await db
      .update(scans)
      .set({ totalCollected: existing.length + 1, updatedAt: nowIso })
      .where(eq(scans.id, scanId));

    await logSecurityAuditEvent(db, {
      workspaceId: scan.workspaceId,
      actorRole: session.role,
      action: "class_e_hypothesis_added",
      targetId: newItem.id,
      metadata: { scanId },
    });

    return NextResponse.json({ item: newItem, totalItems: existing.length + 1 });
  } catch (error) {
    return NextResponse.json(
      {
        error: sanitizePublicError(error, "Failed to log Class E hypothesis"),
      },
      { status: 500 }
    );
  }
}
