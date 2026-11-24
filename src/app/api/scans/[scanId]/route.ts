import { NextResponse } from "next/server";
import { asc, eq, inArray } from "drizzle-orm";
import { getCloudflareEnv, getDb } from "@/db";
import {
  competitorAudits,
  evidenceItems,
  queryLogs,
  scans,
  top5Candidates,
  validationPages,
} from "@/db/schema";
import {
  buildCsvAuditExport,
  buildMarkdownAuditExport,
  buildTransparencyAuditReport,
} from "@/lib/engine/auditReportBuilder";

export async function GET(
  request: Request,
  context: { params: Promise<{ scanId: string }> }
) {
  try {
    const { scanId } = await context.params;
    const url = new URL(request.url);
    const format = url.searchParams.get("format");

    const db = await getDb();
    const [scan] = await db.select().from(scans).where(eq(scans.id, scanId)).limit(1);

    if (!scan) {
      return NextResponse.json({ error: "Scan not found" }, { status: 404 });
    }

    const [items, queries, candidates] = await Promise.all([
      db
        .select()
        .from(evidenceItems)
        .where(eq(evidenceItems.scanId, scanId))
        .orderBy(asc(evidenceItems.evidenceCode)),
      db
        .select()
        .from(queryLogs)
        .where(eq(queryLogs.scanId, scanId))
        .orderBy(asc(queryLogs.id)),
      db
        .select()
        .from(top5Candidates)
        .where(eq(top5Candidates.scanId, scanId))
        .orderBy(asc(top5Candidates.rank)),
    ]);

    const candidateIds = candidates.map((c) => c.id);
    const [audits, pages] =
      candidateIds.length > 0
        ? await Promise.all([
            db
              .select()
              .from(competitorAudits)
              .where(inArray(competitorAudits.candidateId, candidateIds)),
            db
              .select()
              .from(validationPages)
              .where(inArray(validationPages.candidateId, candidateIds)),
          ])
        : [[], []];

    const report = buildTransparencyAuditReport({
      scan,
      evidenceItems: items,
      queryLogs: queries,
      top5Candidates: candidates,
      competitorAudits: audits,
    });

    if (format === "markdown") {
      const md = buildMarkdownAuditExport({
        scan,
        top5Candidates: candidates,
        report,
      });

      try {
        const env = await getCloudflareEnv();
        if (env.EXPORTS_BUCKET) {
          await env.EXPORTS_BUCKET.put(`reports/${scanId}.md`, md, {
            httpMetadata: { contentType: "text/markdown; charset=utf-8" },
          });
        }
      } catch {
        // Non-fatal if R2 bucket is unbound
      }

      return new NextResponse(md, {
        headers: {
          "Content-Type": "text/markdown; charset=utf-8",
          "Content-Disposition": `attachment; filename="gtm-audit-${scan.countryCode.toLowerCase()}-${scanId}.md"`,
        },
      });
    }

    if (format === "csv") {
      const csv = buildCsvAuditExport(report);

      try {
        const env = await getCloudflareEnv();
        if (env.EXPORTS_BUCKET) {
          await env.EXPORTS_BUCKET.put(`reports/${scanId}.csv`, csv, {
            httpMetadata: { contentType: "text/csv; charset=utf-8" },
          });
        }
      } catch {
        // Non-fatal if R2 bucket is unbound
      }

      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="gtm-evidence-${scan.countryCode.toLowerCase()}-${scanId}.csv"`,
        },
      });
    }

    return NextResponse.json({
      scan,
      top5Candidates: candidates,
      competitorAudits: audits,
      validationPages: pages,
      transparencyReport: report,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Failed to fetch scan report",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
