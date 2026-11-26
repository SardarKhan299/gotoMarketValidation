import { eq } from "drizzle-orm";
import { ensureCountryPacksSeeded, getCloudflareEnv, type AppDb } from "@/db";
import {
  competitorAudits,
  evidenceItems,
  queryLogs,
  scans,
  top5Candidates,
} from "@/db/schema";
import { resolveDynamicCountryPack } from "@/db/seedCountryPacks";
import { evaluateHarvestedBatch } from "@/lib/engine/evaluateBatch";
import { harvestCompetitorsForTop5 } from "@/lib/harvester/competitorHarvester";
import {
  harvestCountryEvidence,
  type LiveSourceStats,
  type TargetPlatform,
} from "@/lib/harvester/countryHarvester";

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

export async function resolveApiKeys(): Promise<{
  serperApiKey?: string;
  geminiApiKey?: string;
}> {
  let serperApiKey = process.env.SERPER_API_KEY;
  let geminiApiKey = process.env.GEMINI_API_KEY;
  try {
    const env = (await getCloudflareEnv()) as unknown as Record<string, unknown>;
    if (typeof env.SERPER_API_KEY === "string") serperApiKey = env.SERPER_API_KEY;
    if (typeof env.GEMINI_API_KEY === "string") geminiApiKey = env.GEMINI_API_KEY;
  } catch {
    // Fallback to process.env
  }
  return { serperApiKey, geminiApiKey };
}

export interface LiveScanOutcome {
  ok: boolean;
  scanId: string;
  countryCode: string;
  countryName: string;
  status: "completed" | "failed";
  totalCollected: number;
  top5Count: number;
  liveSourceStats: LiveSourceStats;
  error?: string;
}

/**
 * Executes a 100% live on-the-go scan for a single Tier-1 country and persists
 * results, query logs, Top 5 candidates, and live Class D competitor audits to D1.
 */
export async function executeAndPersistLiveScan(options: {
  db: AppDb;
  countryCode: string;
  platforms: TargetPlatform[];
  customTopic?: string;
}): Promise<LiveScanOutcome> {
  const normalizedCode = options.countryCode.toUpperCase();
  const countryPack = resolveDynamicCountryPack(normalizedCode);

  await ensureCountryPacksSeeded(options.db);
  const { serperApiKey, geminiApiKey } = await resolveApiKeys();

  const scanId = `scan_${countryPack.code.toLowerCase()}_${crypto.randomUUID().slice(0, 8)}`;
  const nowIso = new Date().toISOString();

  await options.db.insert(scans).values({
    id: scanId,
    userId: "workspace-owner",
    countryCode: countryPack.code,
    countryName: countryPack.name,
    platformsJson: JSON.stringify(options.platforms),
    status: "running",
    totalCollected: 0,
    createdAt: nowIso,
  });

  try {
    const harvested = await harvestCountryEvidence({
      countryCode: countryPack.code,
      platforms: options.platforms,
      customTopic: options.customTopic,
      serperApiKey,
    });

    if (harvested.items.length === 0) {
      // Persist query execution logs even on 0 hits for full audit transparency
      const emptyLogs = harvested.queryLogs.map((q, idx) => ({
        id: `${scanId}_q_${String(idx + 1).padStart(3, "0")}`,
        scanId,
        platform: q.platform,
        evidenceClass: q.evidenceClass,
        queryOrEndpoint: q.queryOrEndpoint,
        targetDomain: q.targetDomain,
        resultsCount: q.resultsCount,
        executedAt: q.executedAt,
      }));
      for (const batch of chunkArray(emptyLogs, 8)) {
        await options.db.insert(queryLogs).values(batch);
      }

      await options.db
        .update(scans)
        .set({ status: "failed", totalCollected: 0 })
        .where(eq(scans.id, scanId));

      return {
        ok: false,
        scanId,
        countryCode: countryPack.code,
        countryName: countryPack.name,
        status: "failed",
        totalCollected: 0,
        top5Count: 0,
        liveSourceStats: harvested.liveSourceStats,
        error: `Live search executed ${harvested.queryLogs.length} real endpoints for ${countryPack.name} but returned 0 live items (${harvested.fetchDiagnostics || "check outbound network connectivity or adjust search topic"}).`,
      };
    }

    const evaluated = await evaluateHarvestedBatch({
      countryCode: countryPack.code,
      countryName: countryPack.name,
      items: harvested.items,
      geminiApiKey,
    });

    const competitorResult = await harvestCompetitorsForTop5({
      countryCode: countryPack.code,
      countryName: countryPack.name,
      top5Candidates: evaluated.top5Candidates,
      serperApiKey,
    });

    const evidenceRows = evaluated.scrubbedItems.map((item) => ({
      id: `${scanId}_${item.evidenceCode.toLowerCase()}`,
      scanId,
      evidenceCode: item.evidenceCode,
      platform: item.platform,
      evidenceClass: item.evidenceClass,
      themeSlug: item.themeSlug,
      sourceUrl: item.sourceUrl,
      domainHost: item.domainHost,
      publishedDate: item.publishedDate,
      nativeExcerpt: item.nativeExcerpt,
      englishTranslation: item.englishTranslation,
      hasHardForcingEvent: item.hasHardForcingEvent,
    }));

    for (const batch of chunkArray(evidenceRows, 6)) {
      await options.db.insert(evidenceItems).values(batch);
    }

    const allQueryLogs = [
      ...harvested.queryLogs,
      ...competitorResult.competitorQueryLogs,
    ].map((q, idx) => ({
      id: `${scanId}_q_${String(idx + 1).padStart(3, "0")}`,
      scanId,
      platform: q.platform,
      evidenceClass: q.evidenceClass,
      queryOrEndpoint: q.queryOrEndpoint,
      targetDomain: q.targetDomain,
      resultsCount: q.resultsCount,
      executedAt: q.executedAt,
    }));

    for (const batch of chunkArray(allQueryLogs, 8)) {
      await options.db.insert(queryLogs).values(batch);
    }

    for (const candidate of evaluated.top5Candidates) {
      const candidateId = `${scanId}_top_${candidate.rank}`;
      await options.db.insert(top5Candidates).values({
        id: candidateId,
        scanId,
        rank: candidate.rank,
        themeSlug: candidate.themeSlug,
        problemTitle: candidate.problemTitle,
        platformsJson: JSON.stringify(candidate.platforms),
        persona: candidate.persona,
        problemScenario: candidate.problemScenario,
        currentAlternatives: candidate.currentAlternatives,
        valueProposition: candidate.valueProposition,
        painScore: candidate.painScore,
        wtpScore: candidate.wtpScore,
        frequencyScore: candidate.frequencyScore,
        whitespaceScore: candidate.whitespaceScore,
        organicScore: candidate.organicScore,
        urgencyScore: candidate.urgencyScore,
        finalScore: candidate.finalScore,
        verdict: candidate.verdict,
        killSwitchesJson: JSON.stringify(candidate.killSwitches),
        whyChooseJson: JSON.stringify(candidate.whyChoose),
        citedUrlsJson: JSON.stringify(candidate.citedUrls),
      });

      const audits = competitorResult.auditsByTheme[candidate.themeSlug] ?? [];
      for (let i = 0; i < audits.length; i++) {
        const audit = audits[i];
        await options.db.insert(competitorAudits).values({
          id: `${candidateId}_comp_${i + 1}`,
          candidateId,
          incumbentName: audit.incumbentName,
          platform: audit.platform,
          pricingModel: audit.pricingModel,
          verifiedWeakness: audit.verifiedWeakness,
          competitorUrl: audit.competitorUrl,
          reviewSourceUrl: audit.reviewSourceUrl,
        });
      }
    }

    await options.db
      .update(scans)
      .set({
        status: "completed",
        totalCollected: evidenceRows.length,
      })
      .where(eq(scans.id, scanId));

    return {
      ok: true,
      scanId,
      countryCode: countryPack.code,
      countryName: countryPack.name,
      status: "completed",
      totalCollected: evidenceRows.length,
      top5Count: evaluated.top5Candidates.length,
      liveSourceStats: harvested.liveSourceStats,
    };
  } catch (err) {
    await options.db
      .update(scans)
      .set({ status: "failed" })
      .where(eq(scans.id, scanId));
    throw err;
  }
}
