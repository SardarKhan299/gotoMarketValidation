import { NextResponse } from "next/server";
import { asc, eq, inArray } from "drizzle-orm";
import { getCloudflareEnv, getDb } from "@/db";
import {
  competitorAudits,
  evidenceItems,
  feasibilityGates,
  queryLogs,
  scans,
  top5Candidates,
  validationPages,
  type Top5CandidateRow,
} from "@/db/schema";
import {
  compareEngineWithGate,
  defaultGatePlatform,
  deriveSeedKeyword,
  evaluateZeroCostGate,
  formatFeasibilityCsvSection,
  formatFeasibilityMarkdownSection,
  isGatePlatform,
  type EngineVerdict,
  type FeasibilityAutoSignals,
  type FeasibilityExportEntry,
  type FeasibilityManualInputs,
} from "@/lib/feasibility/zeroCostGate";
import {
  buildCsvAuditExport,
  buildMarkdownAuditExport,
  buildTransparencyAuditReport,
} from "@/lib/engine/auditReportBuilder";
import { buildDynamicCandidateFromCluster } from "@/lib/engine/evaluateBatch";
import { classifyProblemCategory } from "@/lib/engine/problemCategories";
import type { EvidenceClass, RawHarvestedItem, TargetPlatform } from "@/lib/harvester/countryHarvester";
import {
  canAdminWorkspace,
  logSecurityAuditEvent,
  resolveWorkspaceSession,
  sanitizePublicError,
  verifyScanAccess,
} from "@/lib/security/session";

/**
 * Deduplicates legacy duplicate Top 5 categories purely in memory without mutating D1 during GET.
 */
function deduplicateTop5InMemory(
  scan: { countryCode: string; countryName: string },
  candidates: Top5CandidateRow[],
  items: Array<typeof evidenceItems.$inferSelect>
): Top5CandidateRow[] {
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
  const working = [...candidates];

  for (let i = 0; i < working.length; i++) {
    const c = working[i];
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

  if (duplicateIndices.length === 0 || items.length === 0) {
    return working;
  }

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
  const output: Top5CandidateRow[] = [];

  for (let i = 0; i < working.length; i++) {
    if (!duplicateIndices.includes(i)) {
      output.push(working[i]);
      continue;
    }
    const nextEntry = sortedReplacements[repCursor++];
    if (!nextEntry) continue;
    const [repCatId, repItems] = nextEntry;
    seenCats.add(repCatId);
    const repSlug = `${scan.countryCode.toLowerCase()}-${repCatId.replace(/_/g, "-")}`;
    const synthesized = buildDynamicCandidateFromCluster(
      repSlug,
      repItems,
      scan.countryCode,
      scan.countryName
    );
    output.push({
      ...working[i],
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
    });
  }

  return output
    .sort((a, b) => b.finalScore - a.finalScore)
    .map((c, idx) => ({ ...c, rank: idx + 1 }));
}

export async function GET(
  request: Request,
  context: { params: Promise<{ scanId: string }> }
) {
  try {
    const { scanId } = await context.params;
    const url = new URL(request.url);
    const format = url.searchParams.get("format");
    const shareToken =
      url.searchParams.get("share") || request.headers.get("x-share-token");

    const session = await resolveWorkspaceSession(request);
    const db = await getDb();
    const [scan] = await db.select().from(scans).where(eq(scans.id, scanId)).limit(1);

    if (!scan) {
      return NextResponse.json({ error: "Scan not found" }, { status: 404 });
    }

    const access = await verifyScanAccess({
      db,
      scan,
      session,
      shareToken,
      requireWrite: false,
    });
    if (!access.allowed) {
      return NextResponse.json(
        { error: access.reason || "Forbidden: unauthorized access to scan report" },
        { status: 403 }
      );
    }

    const [items, queries, rawCandidates] = await Promise.all([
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

    const candidates = deduplicateTop5InMemory(scan, rawCandidates, items);
    const candidateIds = candidates.map((c) => c.id);

    const [audits, pages, savedFeasibilityRows] =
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
            db
              .select()
              .from(feasibilityGates)
              .where(eq(feasibilityGates.scanId, scanId)),
          ])
        : [[], [], []];

    const feasibilityExportEntries: FeasibilityExportEntry[] = savedFeasibilityRows
      .map((row) => {
        const cand = candidates.find((c) => c.id === row.candidateId);
        if (!cand) return null;
        let candPlatforms: string[] = ["Web / SaaS"];
        let killSwitches: string[] = [];
        let manualInputs: FeasibilityManualInputs = {};
        let autoSignals: FeasibilityAutoSignals | null = null;
        try {
          candPlatforms = JSON.parse(cand.platformsJson) as string[];
        } catch {}
        try {
          killSwitches = JSON.parse(cand.killSwitchesJson) as string[];
        } catch {}
        try {
          manualInputs = JSON.parse(row.manualInputsJson) as FeasibilityManualInputs;
        } catch {}
        try {
          autoSignals = row.autoSignalsJson
            ? (JSON.parse(row.autoSignalsJson) as FeasibilityAutoSignals)
            : null;
        } catch {}
        const platform = isGatePlatform(row.platform)
          ? row.platform
          : defaultGatePlatform(candPlatforms);
        const gate = evaluateZeroCostGate(platform, manualInputs, autoSignals);
        const comparison = compareEngineWithGate({
          engineVerdict: cand.verdict as EngineVerdict,
          engineScore: cand.finalScore,
          killSwitchCount: killSwitches.length,
          gate,
        });
        return {
          rank: cand.rank,
          problemTitle: cand.problemTitle,
          platform,
          targetKeyword:
            row.targetKeyword?.trim() || deriveSeedKeyword(cand.themeSlug, scan.countryCode),
          engineVerdict: cand.verdict as EngineVerdict,
          engineScore: cand.finalScore,
          gate,
          comparison,
          manualInputs,
        };
      })
      .filter((e): e is FeasibilityExportEntry => e !== null)
      .sort((a, b) => a.rank - b.rank);

    const report = buildTransparencyAuditReport({
      scan,
      evidenceItems: items,
      queryLogs: queries,
      top5Candidates: candidates,
      competitorAudits: audits,
    });

    if (format === "markdown") {
      const md =
        buildMarkdownAuditExport({
          scan,
          top5Candidates: candidates,
          report,
        }) + formatFeasibilityMarkdownSection(feasibilityExportEntries);

      await logSecurityAuditEvent(db, {
        workspaceId: scan.workspaceId,
        actorRole: access.effectiveRole,
        action: "report_exported_markdown",
        targetId: scanId,
        metadata: { viaShare: Boolean(access.viaShare) },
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
          "Cache-Control": "private, no-store",
        },
      });
    }

    if (format === "csv") {
      const csv =
        buildCsvAuditExport(report) + formatFeasibilityCsvSection(feasibilityExportEntries);

      await logSecurityAuditEvent(db, {
        workspaceId: scan.workspaceId,
        actorRole: access.effectiveRole,
        action: "report_exported_csv",
        targetId: scanId,
        metadata: { viaShare: Boolean(access.viaShare) },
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
          "Cache-Control": "private, no-store",
        },
      });
    }

    return NextResponse.json(
      {
        scan,
        accessRole: access.effectiveRole,
        viaShare: Boolean(access.viaShare),
        top5Candidates: candidates,
        competitorAudits: audits,
        validationPages: pages,
        transparencyReport: report,
      },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  } catch (error) {
    return NextResponse.json(
      {
        error: sanitizePublicError(error, "Failed to fetch scan report"),
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ scanId: string }> }
) {
  try {
    const { scanId } = await context.params;
    const session = await resolveWorkspaceSession(request);
    if (!canAdminWorkspace(session.role)) {
      return NextResponse.json(
        { error: "Only workspace owners or administrators can delete saved scans" },
        { status: 403 }
      );
    }

    const db = await getDb();
    const [scan] = await db.select().from(scans).where(eq(scans.id, scanId)).limit(1);
    if (!scan) {
      return NextResponse.json({ error: "Scan not found" }, { status: 404 });
    }
    if (scan.workspaceId !== session.workspaceId) {
      return NextResponse.json(
        { error: "Forbidden: scan belongs to another workspace" },
        { status: 403 }
      );
    }

    await db.delete(scans).where(eq(scans.id, scanId));
    await logSecurityAuditEvent(db, {
      workspaceId: session.workspaceId,
      actorRole: session.role,
      action: "scan_deleted",
      targetId: scanId,
      metadata: { countryCode: scan.countryCode },
    });

    return NextResponse.json({ deleted: true, scanId });
  } catch (error) {
    return NextResponse.json(
      { error: sanitizePublicError(error, "Failed to delete scan") },
      { status: 500 }
    );
  }
}
