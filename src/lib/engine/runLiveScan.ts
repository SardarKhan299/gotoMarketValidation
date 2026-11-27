import { and, count, desc, eq, inArray } from "drizzle-orm";
import { ensureCountryPacksSeeded, getCloudflareEnv, type AppDb } from "@/db";
import {
  competitorAudits,
  evidenceItems,
  queryLogs,
  scans,
  top5Candidates,
  type EvidenceSourceType,
  type ScanStatusValue,
} from "@/db/schema";
import { resolveDynamicCountryPack } from "@/db/seedCountryPacks";
import {
  evaluateHarvestedBatch,
  SCORING_RULE_VERSION,
} from "@/lib/engine/evaluateBatch";
import { stripBracketPrefixes } from "@/lib/engine/problemCategories";
import { harvestCompetitorsForTop5 } from "@/lib/harvester/competitorHarvester";
import {
  harvestCountryEvidence,
  type HarvestResult,
  type LiveSourceStats,
  type TargetPlatform,
} from "@/lib/harvester/countryHarvester";
import { DEFAULT_WORKSPACE_ID, sanitizePublicError } from "@/lib/security/session";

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
  stripeSecretKey?: string;
}> {
  let serperApiKey = process.env.SERPER_API_KEY;
  let geminiApiKey = process.env.GEMINI_API_KEY;
  let stripeSecretKey = process.env.STRIPE_SECRET_KEY;
  try {
    const env = (await getCloudflareEnv()) as unknown as Record<string, unknown>;
    if (typeof env.SERPER_API_KEY === "string") serperApiKey = env.SERPER_API_KEY;
    if (typeof env.GEMINI_API_KEY === "string") geminiApiKey = env.GEMINI_API_KEY;
    if (typeof env.STRIPE_SECRET_KEY === "string") stripeSecretKey = env.STRIPE_SECRET_KEY;
  } catch {
    // Fallback to process.env
  }
  return { serperApiKey, geminiApiKey, stripeSecretKey };
}

function classifyEvidenceSourceType(
  domainHost: string,
  evidenceClass: string
): EvidenceSourceType {
  const h = domainHost.toLowerCase();
  if (evidenceClass === "E") return "user_assumption";
  if (
    h.includes("worldbank.org") ||
    h.includes("europa.eu") ||
    h.includes("ons.gov.uk") ||
    h.includes("data.gov") ||
    h.includes("wikidata.org") ||
    h.includes("developer.apple.com") ||
    h === "play.google" ||
    /\.(gov|gouv|govt)(\.[a-z]{2})?$/.test(h)
  ) {
    return "verified_source_fact";
  }
  return "observed_market_data";
}

function deriveSourceTitle(text: string, fallbackHost: string): string {
  const cleaned = stripBracketPrefixes(text).replace(/\s+/g, " ").trim();
  if (!cleaned) return fallbackHost;
  const splitDash = cleaned.split(/\s+[—–:]\s+/)[0] ?? cleaned;
  return splitDash.slice(0, 140);
}

const EMPTY_SOURCE_STATS: LiveSourceStats = {
  serperHits: 0,
  redditHits: 0,
  appleRssHits: 0,
  playStoreHits: 0,
  fdroidHits: 0,
  googleNewsHits: 0,
  hackerNewsHits: 0,
  stackExchangeHits: 0,
  githubHits: 0,
  openDataHits: 0,
  classCounts: { A: 0, B: 0, C: 0, D: 0 },
  totalLiveFetched: 0,
  queriesExecuted: 0,
  serperEnabled: false,
};

export interface LiveScanOutcome {
  ok: boolean;
  deduplicated?: boolean;
  scanId: string;
  countryCode: string;
  countryName: string;
  status: ScanStatusValue;
  totalCollected: number;
  top5Count: number;
  scoringVersion: string;
  liveSourceStats: LiveSourceStats;
  providerDiagnostics?: string;
  error?: string;
}

export interface ExecuteLiveScanOptions {
  db: AppDb;
  countryCode: string;
  platforms: TargetPlatform[];
  customTopic?: string;
  targetCustomer?: string;
  objective?: string;
  workspaceId?: string;
  userId?: string;
  idempotencyKey?: string;
  jobId?: string;
  harvestOverride?: (args: {
    countryCode: string;
    platforms: TargetPlatform[];
    customTopic?: string;
    serperApiKey?: string;
  }) => Promise<HarvestResult>;
}

/**
 * Executes a live scan for a single country and persists results, provenance metadata,
 * query logs, Top 5 candidates, and Class D competitor audits to D1.
 */
export async function executeAndPersistLiveScan(
  options: ExecuteLiveScanOptions
): Promise<LiveScanOutcome> {
  const normalizedCode = options.countryCode.trim().toUpperCase();
  const countryPack = resolveDynamicCountryPack(normalizedCode);
  const workspaceId = options.workspaceId || DEFAULT_WORKSPACE_ID;
  const userId = options.userId || "workspace-owner";

  await ensureCountryPacksSeeded(options.db);

  // Idempotency guard: prevent duplicate scan creation on retries or double clicks
  if (options.idempotencyKey) {
    const [existing] = await options.db
      .select()
      .from(scans)
      .where(
        and(
          eq(scans.workspaceId, workspaceId),
          eq(scans.idempotencyKey, options.idempotencyKey),
          inArray(scans.status, ["queued", "running", "completed", "completed_with_errors"])
        )
      )
      .orderBy(desc(scans.createdAt))
      .limit(1);

    if (existing) {
      const [candCount] = await options.db
        .select({ cnt: count() })
        .from(top5Candidates)
        .where(eq(top5Candidates.scanId, existing.id));

      return {
        ok: existing.status !== "failed" && existing.status !== "cancelled",
        deduplicated: true,
        scanId: existing.id,
        countryCode: existing.countryCode,
        countryName: existing.countryName,
        status: existing.status,
        totalCollected: existing.totalCollected,
        top5Count: Number(candCount?.cnt ?? 0),
        scoringVersion: existing.scoringVersion || SCORING_RULE_VERSION,
        liveSourceStats: EMPTY_SOURCE_STATS,
      };
    }
  }

  const { serperApiKey, geminiApiKey } = await resolveApiKeys();

  const scanId = `scan_${countryPack.code.toLowerCase()}_${crypto.randomUUID().slice(0, 8)}`;
  const nowIso = new Date().toISOString();

  await options.db.insert(scans).values({
    id: scanId,
    userId,
    workspaceId,
    countryCode: countryPack.code,
    countryName: countryPack.name,
    platformsJson: JSON.stringify(options.platforms),
    customTopic: options.customTopic ?? null,
    targetCustomer: options.targetCustomer ?? null,
    objective: options.objective ?? null,
    idempotencyKey: options.idempotencyKey ?? null,
    jobId: options.jobId ?? null,
    status: "running",
    totalCollected: 0,
    scoringVersion: SCORING_RULE_VERSION,
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  try {
    const harvestFn = options.harvestOverride ?? harvestCountryEvidence;
    const harvested = await harvestFn({
      countryCode: countryPack.code,
      platforms: options.platforms,
      customTopic: options.customTopic,
      serperApiKey,
    });

    if (harvested.items.length === 0) {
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

      const safeErr = `Live search executed ${harvested.queryLogs.length} real endpoints for ${countryPack.name} but returned 0 live items (${harvested.fetchDiagnostics || "check outbound network connectivity or adjust search topic"}).`;

      await options.db
        .update(scans)
        .set({
          status: "failed",
          totalCollected: 0,
          errorMessage: safeErr,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(scans.id, scanId));

      return {
        ok: false,
        scanId,
        countryCode: countryPack.code,
        countryName: countryPack.name,
        status: "failed",
        totalCollected: 0,
        top5Count: 0,
        scoringVersion: SCORING_RULE_VERSION,
        liveSourceStats: harvested.liveSourceStats,
        providerDiagnostics: harvested.fetchDiagnostics,
        error: safeErr,
      };
    }

    const evaluated = await evaluateHarvestedBatch({
      countryCode: countryPack.code,
      countryName: countryPack.name,
      items: harvested.items,
      geminiApiKey,
    });

    const competitorResult = options.harvestOverride
      ? { auditsByTheme: {}, competitorQueryLogs: [] }
      : await harvestCompetitorsForTop5({
          countryCode: countryPack.code,
          countryName: countryPack.name,
          top5Candidates: evaluated.top5Candidates,
          serperApiKey,
        });

    const retrievedAtIso = new Date().toISOString();
    const evidenceRows = evaluated.scrubbedItems.map((item) => ({
      id: `${scanId}_${item.evidenceCode.toLowerCase()}`,
      scanId,
      evidenceCode: item.evidenceCode,
      platform: item.platform,
      evidenceClass: item.evidenceClass,
      themeSlug: item.themeSlug,
      sourceTitle: deriveSourceTitle(
        item.englishTranslation || item.nativeExcerpt,
        item.domainHost
      ),
      sourceUrl: item.sourceUrl,
      domainHost: item.domainHost,
      publishedDate: item.publishedDate,
      retrievedAt: retrievedAtIso,
      sourceType: classifyEvidenceSourceType(item.domainHost, item.evidenceClass),
      verificationStatus: "public_url_verified",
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

    const zeroHitQueries = harvested.queryLogs.filter((q) => q.resultsCount === 0).length;
    const hasHeavyProviderErrors =
      Boolean(harvested.fetchDiagnostics && harvested.fetchDiagnostics !== "none") &&
      harvested.queryLogs.length > 0 &&
      zeroHitQueries / harvested.queryLogs.length >= 0.75;

    const finalStatus: ScanStatusValue = hasHeavyProviderErrors
      ? "completed_with_errors"
      : "completed";
    const partialWarning = hasHeavyProviderErrors
      ? `Completed with partial provider errors: ${harvested.fetchDiagnostics}`
      : null;

    await options.db
      .update(scans)
      .set({
        status: finalStatus,
        totalCollected: evidenceRows.length,
        errorMessage: partialWarning,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(scans.id, scanId));

    return {
      ok: true,
      scanId,
      countryCode: countryPack.code,
      countryName: countryPack.name,
      status: finalStatus,
      totalCollected: evidenceRows.length,
      top5Count: evaluated.top5Candidates.length,
      scoringVersion: SCORING_RULE_VERSION,
      liveSourceStats: harvested.liveSourceStats,
      providerDiagnostics: harvested.fetchDiagnostics,
      ...(partialWarning ? { error: partialWarning } : {}),
    };
  } catch (err) {
    const safeMsg = sanitizePublicError(err, "Live scan failed unexpectedly");
    await options.db
      .update(scans)
      .set({
        status: "failed",
        errorMessage: safeMsg,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(scans.id, scanId));
    throw err;
  }
}
