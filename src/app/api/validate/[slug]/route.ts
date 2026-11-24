import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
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
