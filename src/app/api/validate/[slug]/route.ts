import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { scans, top5Candidates, validationLeads, validationPages } from "@/db/schema";
import { getMarketCostBenchmark } from "@/lib/engine/marketingEconomics";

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

    const [scan, leads] = await Promise.all([
      candidate
        ? db.select().from(scans).where(eq(scans.id, candidate.scanId)).limit(1).then((r) => r[0] ?? null)
        : Promise.resolve(null),
      db.select().from(validationLeads).where(eq(validationLeads.validationPageId, page.id)),
    ]);

    const marketCostBenchmark = getMarketCostBenchmark(scan?.countryCode ?? "US");

    return NextResponse.json({
      validationPage: page,
      candidate: candidate ?? null,
      scan: scan ?? null,
      marketCostBenchmark,
      leadsCount: leads.length,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Failed to load validation landing page",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}

const DeleteLeadSchema = z.object({
  email: z.string().email(),
});

/**
 * DELETE /api/validate/[slug]
 * Mandatory Step 13 (MVP Tech & Compliance): 1-click GDPR/AVG user data deletion for stored waitlist/pilot leads.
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
    const existing = await db
      .select()
      .from(validationLeads)
      .where(
        and(
          eq(validationLeads.slug, slug),
          eq(validationLeads.email, parsed.data.email.trim())
        )
      );

    await db
      .delete(validationLeads)
      .where(
        and(
          eq(validationLeads.slug, slug),
          eq(validationLeads.email, parsed.data.email.trim())
        )
      );

    return NextResponse.json({
      deleted: true,
      removedRecords: existing.length,
      slug,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Failed to delete user data",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
