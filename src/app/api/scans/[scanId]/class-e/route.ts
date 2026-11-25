import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { evidenceItems, scans } from "@/db/schema";
import { scrubPiiDeterministic } from "@/lib/engine/evaluateBatch";

const AddClassESchema = z.object({
  excerpt: z.string().min(10).max(400),
  themeSlug: z.string().max(80).optional(),
  platform: z.enum(["Web / SaaS", "Android", "iOS"]).default("Web / SaaS"),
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
    const newItem = {
      id: `${scanId}_e_${crypto.randomUUID().slice(0, 6)}`,
      scanId,
      evidenceCode: `EVD-${String(nextNum).padStart(3, "0")}`,
      platform: parsed.data.platform,
      evidenceClass: "E" as const,
      themeSlug:
        parsed.data.themeSlug?.trim() || `${scan.countryCode.toLowerCase()}-internal-hypothesis`,
      sourceUrl: "internal://hypothesis-log",
      domainHost: "internal.hypothesis",
      publishedDate: new Date().toISOString().slice(0, 10),
      nativeExcerpt: `[Class E Internal Hypothesis] ${scrubbed}`,
      englishTranslation: `[Class E Internal Hypothesis] ${scrubbed}`,
      hasHardForcingEvent: false,
    };

    await db.insert(evidenceItems).values(newItem);
    await db
      .update(scans)
      .set({ totalCollected: existing.length + 1 })
      .where(eq(scans.id, scanId));

    return NextResponse.json({ item: newItem, totalItems: existing.length + 1 });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Failed to log Class E hypothesis",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
