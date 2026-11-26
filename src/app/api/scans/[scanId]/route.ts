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
import { buildDynamicCandidateFromCluster } from "@/lib/engine/evaluateBatch";
import { classifyProblemCategory } from "@/lib/engine/problemCategories";
import type { EvidenceClass, RawHarvestedItem, TargetPlatform } from "@/lib/harvester/countryHarvester";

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

    // Enforce zero category repeats in Top 5 even on older pre-existing saved scans
    const parsePrimaryPlatform = (jsonStr: string) => {
      try {
        const arr = JSON.parse(jsonStr) as string[];
        return arr[0] ?? "Web / SaaS";
      } catch {
        return "Web / SaaS";
      }
    };
    const seenCats = new Set<string>();
    const duplicateIndices: number[] = [];
    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      const cat = classifyProblemCategory({
        themeSlug: c.themeSlug,
        text: `${c.problemTitle} ${c.problemScenario}`,
        platform: parsePrimaryPlatform(c.platformsJson),
      });
      if (seenCats.has(cat.id)) {
        duplicateIndices.push(i);
      } else {
        seenCats.add(cat.id);
      }
    }

    if (duplicateIndices.length > 0 && items.length > 0) {
      const unusedCatBuckets = new Map<string, RawHarvestedItem[]>();
      for (const item of items) {
        const cat = classifyProblemCategory({
          themeSlug: item.themeSlug,
          text: item.englishTranslation ?? item.nativeExcerpt,
          platform: item.platform,
          evidenceClass: item.evidenceClass,
        });
        if (cat.id === "macro_trends" || seenCats.has(cat.id)) continue;
        const arr = unusedCatBuckets.get(cat.id) ?? [];
        arr.push({
          evidenceCode: item.evidenceCode,
          platform: item.platform as TargetPlatform,
          evidenceClass: (item.evidenceClass === "E" ? "A" : item.evidenceClass) as EvidenceClass,
          themeSlug: item.themeSlug ?? `${scan.countryCode.toLowerCase()}-${cat.id.replace(/_/g, "-")}`,
          sourceUrl: item.sourceUrl,
          domainHost: item.domainHost,
          publishedDate: item.publishedDate ?? "",
          nativeExcerpt: item.nativeExcerpt,
          englishTranslation: item.englishTranslation ?? item.nativeExcerpt,
          hasHardForcingEvent: Boolean(item.hasHardForcingEvent),
        });
        unusedCatBuckets.set(cat.id, arr);
      }

      const sortedReplacements = Array.from(unusedCatBuckets.entries()).sort(
        (a, b) => b[1].length - a[1].length
      );
      let repCursor = 0;

      for (const dupIdx of duplicateIndices) {
        const dupCand = candidates[dupIdx];
        const nextEntry = sortedReplacements[repCursor++];
        if (!nextEntry) {
          // If no unused category exists in the scan, drop the duplicate instead of repeating
          await db.delete(top5Candidates).where(eq(top5Candidates.id, dupCand.id));
          candidates[dupIdx] = null as unknown as typeof dupCand;
          continue;
        }
        const [repCatId, repItems] = nextEntry;
        seenCats.add(repCatId);
        const repSlug = `${scan.countryCode.toLowerCase()}-${repCatId.replace(/_/g, "-")}`;
        const synthesized = buildDynamicCandidateFromCluster(
          repSlug,
          repItems,
          scan.countryCode,
          scan.countryName
        );
        const updatedFields = {
          themeSlug: synthesized.themeSlug,
          problemTitle: synthesized.problemTitle,
          platformsJson: JSON.stringify(synthesized.platforms),
          persona: synthesized.persona,
          problemScenario: synthesized.problemScenario,
          currentAlternatives: synthesized.currentAlternatives,
          valueProposition: synthesized.valueProposition,
          painScore: synthesized.painScore,
          wtpScore: synthesized.wtpScore,
          frequencyScore: synthesized.frequencyScore,
          whitespaceScore: synthesized.whitespaceScore,
          organicScore: synthesized.organicScore,
          urgencyScore: synthesized.urgencyScore,
          finalScore: synthesized.finalScore,
          verdict: synthesized.verdict,
          killSwitchesJson: JSON.stringify(synthesized.killSwitches),
          whyChooseJson: JSON.stringify(synthesized.whyChoose),
          citedUrlsJson: JSON.stringify(synthesized.citedUrls),
        };
        await db
          .update(top5Candidates)
          .set(updatedFields)
          .where(eq(top5Candidates.id, dupCand.id));
        candidates[dupIdx] = { ...dupCand, ...updatedFields };
      }

      const compact = candidates
        .filter(Boolean)
        .sort((a, b) => b.finalScore - a.finalScore)
        .map((c, idx) => ({ ...c, rank: idx + 1 }));
      for (const c of compact) {
        await db
          .update(top5Candidates)
          .set({ rank: c.rank })
          .where(eq(top5Candidates.id, c.id));
      }
      candidates.splice(0, candidates.length, ...compact);
    }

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
        const env = (await getCloudflareEnv()) as unknown as {
          EXPORTS_BUCKET?: {
            put: (
              key: string,
              val: string,
              opts?: { httpMetadata?: { contentType?: string } }
            ) => Promise<unknown>;
          };
        };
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
        const env = (await getCloudflareEnv()) as unknown as {
          EXPORTS_BUCKET?: {
            put: (
              key: string,
              val: string,
              opts?: { httpMetadata?: { contentType?: string } }
            ) => Promise<unknown>;
          };
        };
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
