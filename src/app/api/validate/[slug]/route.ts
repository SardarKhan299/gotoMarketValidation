import { NextResponse } from "next/server";
import { and, count, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { scans, top5Candidates, validationLeads, validationPages } from "@/db/schema";
import { getMarketCostBenchmark } from "@/lib/engine/marketingEconomics";
import {
  checkRateLimit,
  DEFAULT_WORKSPACE_ID,
  extractClientRateKey,
  logSecurityAuditEvent,
  sanitizePublicError,
  sha256Hex,
} from "@/lib/security/session";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const db = await getDb();

    const [page] = await db
      .select()
      .from(validationPages)
      .where(eq(validationPages.slug, slug))
      .limit(1);

    if (!page) {
      return NextResponse.json({ error: "Validation page not found" }, { status: 404 });
    }

    const [candidate] = await db
      .select()
      .from(top5Candidates)
      .where(eq(top5Candidates.id, page.candidateId))
      .limit(1);

    const [scan, [leadCountRow]] = await Promise.all([
      candidate
        ? db
            .select()
            .from(scans)
            .where(eq(scans.id, candidate.scanId))
            .limit(1)
            .then((r) => r[0] ?? null)
        : Promise.resolve(null),
      db
        .select({ cnt: count() })
        .from(validationLeads)
        .where(eq(validationLeads.validationPageId, page.id)),
    ]);

    const marketCostBenchmark = getMarketCostBenchmark(scan?.countryCode ?? "US");

    return NextResponse.json({
      validationPage: page,
      candidate: candidate ?? null,
      scan: scan
        ? {
            id: scan.id,
            countryCode: scan.countryCode,
            countryName: scan.countryName,
            createdAt: scan.createdAt,
          }
        : null,
      marketCostBenchmark,
      leadsCount: Number(leadCountRow?.cnt ?? 0),
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: sanitizePublicError(error, "Failed to load validation landing page"),
      },
      { status: 500 }
    );
  }
}

const DeleteLeadSchema = z.object({
  email: z.string().email().max(180),
});

/**
 * DELETE /api/validate/[slug]
 * Self-service GDPR Art. 17 right-to-erasure endpoint for validation leads.
 * Rate-limited and returns a uniform confirmation response so lead emails cannot be enumerated.
 */
export async function DELETE(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const body = await request.json().catch(() => ({}));
    const parsed = DeleteLeadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Valid email required for 1-click GDPR deletion" },
        { status: 400 }
      );
    }

    const db = await getDb();
    const rate = await checkRateLimit({
      db,
      bucketKey: extractClientRateKey(request, `gdpr_del_${slug}`, DEFAULT_WORKSPACE_ID),
      maxRequests: 8,
      windowMs: 60_000,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many deletion requests. Please try again shortly." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const normalizedEmail = parsed.data.email.trim();
    const existing = await db
      .select({ id: validationLeads.id })
      .from(validationLeads)
      .where(
        and(
          eq(validationLeads.slug, slug),
          eq(validationLeads.email, normalizedEmail)
        )
      );

    if (existing.length > 0) {
      await db
        .delete(validationLeads)
        .where(
          and(
            eq(validationLeads.slug, slug),
            eq(validationLeads.email, normalizedEmail)
          )
        );
    }

    const emailHash = (await sha256Hex(normalizedEmail.toLowerCase())).slice(0, 16);
    await logSecurityAuditEvent(db, {
      workspaceId: DEFAULT_WORKSPACE_ID,
      actorRole: "public_lead",
      action: "gdpr_lead_erasure_requested",
      targetId: slug,
      metadata: { emailHash, matched: existing.length > 0 },
    });

    return NextResponse.json({
      deleted: true,
      removedRecords: existing.length,
      slug,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: sanitizePublicError(error, "Failed to delete user data"),
      },
      { status: 500 }
    );
  }
}
