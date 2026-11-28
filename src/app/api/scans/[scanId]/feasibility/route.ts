import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import {
  competitorAudits,
  evidenceItems,
  feasibilityGates,
  scans,
  top5Candidates,
} from "@/db/schema";
import { COUNTRY_PACK_SEEDS } from "@/db/seedCountryPacks";
import { getMarketCostBenchmark } from "@/lib/engine/marketingEconomics";
import {
  computeAutoSignals,
  fetchIosTopApps,
} from "@/lib/feasibility/autoSignals";
import {
  ANDROID_MONETIZATION_SDKS,
  buildVerificationLinks,
  compareEngineWithGate,
  defaultGatePlatform,
  deriveSeedKeyword,
  evaluateZeroCostGate,
  GATE_PLATFORMS,
  isGatePlatform,
  type EngineVerdict,
  type FeasibilityAutoSignals,
  type FeasibilityManualInputs,
  type GatePlatform,
} from "@/lib/feasibility/zeroCostGate";
import {
  checkRateLimit,
  extractClientRateKey,
  logSecurityAuditEvent,
  resolveWorkspaceSession,
  sanitizePublicError,
  verifyScanAccess,
} from "@/lib/security/session";

const ManualInputsSchema = z.object({
  webMonthlySearches: z.number().int().min(0).max(100_000_000).nullable().optional(),
  webTopOfPageBid: z.number().min(0).max(10_000).nullable().optional(),
  webSimilarwebMonthlyVisits: z.number().int().min(0).max(10_000_000_000).nullable().optional(),
  webSimilarwebBounceRatePct: z.number().min(0).max(100).nullable().optional(),
  webTop5WeakSupply: z.boolean().nullable().optional(),
  webMetaAd60Days: z.boolean().nullable().optional(),
  webClearAdvantage: z.boolean().nullable().optional(),
  iosSearchPopularity: z.number().int().min(0).max(100).nullable().optional(),
  iosSuggestedBid: z.number().min(0).max(10_000).nullable().optional(),
  iosTopAppsWeak: z.boolean().nullable().optional(),
  iosIapMonthlyPrice: z.number().min(0).max(10_000).nullable().optional(),
  iosTopComplaints: z.array(z.string().trim().max(240)).max(3).nullable().optional(),
  iosFixesTopComplaint: z.boolean().nullable().optional(),
  androidAutocompletePhrases: z.array(z.string().trim().max(120)).max(12).nullable().optional(),
  androidRisingTrend: z.boolean().nullable().optional(),
  androidAsoTitleGap: z.boolean().nullable().optional(),
  androidNewAppVelocity: z.boolean().nullable().optional(),
  androidMonetizationSdks: z.array(z.enum(ANDROID_MONETIZATION_SDKS)).max(10).nullable().optional(),
  androidClearAdvantage: z.boolean().nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

const ClientIosAppSchema = z.object({
  name: z.string().trim().min(1).max(120),
  seller: z.string().trim().max(120).nullable().optional(),
  rating: z.number().min(0).max(5).nullable().optional(),
  ratingCount: z.number().int().min(0).max(500_000_000).nullable().optional(),
  lastUpdatedIso: z.string().trim().max(40).nullable().optional(),
  daysSinceUpdate: z.number().int().min(0).max(20_000).nullable().optional(),
  price: z.string().trim().max(40).nullable().optional(),
  url: z
    .string()
    .trim()
    .max(300)
    .refine((u) => /^https:\/\/(apps|itunes)\.apple\.com\//i.test(u), "Must be an Apple App Store URL")
    .nullable()
    .optional(),
  isWeak: z.boolean(),
});

const UpsertFeasibilitySchema = z.object({
  candidateId: z.string().trim().min(2).max(120),
  platform: z.enum(GATE_PLATFORMS).optional(),
  targetKeyword: z.string().trim().min(1).max(120).optional(),
  manualInputs: ManualInputsSchema.optional(),
  refreshAutoSignals: z.boolean().optional().default(false),
  clientIosApps: z.array(ClientIosAppSchema).max(5).optional(),
});

function safeParseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function extractDomainFromUrl(url: string | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

function buildGatePayloadForCandidate(options: {
  candidate: typeof top5Candidates.$inferSelect;
  scanCountryCode: string;
  countryIso2: string;
  savedRow: typeof feasibilityGates.$inferSelect | undefined;
  candidateEvidence: Array<typeof evidenceItems.$inferSelect>;
  candidateAudits: Array<typeof competitorAudits.$inferSelect>;
  benchmarkSearchCpc: string | null;
}) {
  const { candidate, scanCountryCode, countryIso2, savedRow, candidateEvidence, candidateAudits, benchmarkSearchCpc } = options;
  const candidatePlatforms = safeParseJson<string[]>(candidate.platformsJson, ["Web / SaaS"]);
  const platform: GatePlatform =
    savedRow && isGatePlatform(savedRow.platform)
      ? savedRow.platform
      : defaultGatePlatform(candidatePlatforms);
  const targetKeyword =
    savedRow?.targetKeyword?.trim() || deriveSeedKeyword(candidate.themeSlug, scanCountryCode);
  const manualInputs = safeParseJson<FeasibilityManualInputs>(savedRow?.manualInputsJson, {});
  const citedUrls = safeParseJson<string[]>(candidate.citedUrlsJson, []);
  const killSwitches = safeParseJson<string[]>(candidate.killSwitchesJson, []);

  let autoSignals = safeParseJson<FeasibilityAutoSignals | null>(savedRow?.autoSignalsJson, null);
  if (!autoSignals) {
    autoSignals = computeAutoSignals({
      targetKeyword,
      countryIso2,
      citedUrls,
      candidateEvidence,
      competitorAudits: candidateAudits,
      ios: { status: "skipped", apps: [] },
      benchmarkSearchCpc,
    });
  }

  const gate = evaluateZeroCostGate(platform, manualInputs, autoSignals);
  const comparison = compareEngineWithGate({
    engineVerdict: candidate.verdict as EngineVerdict,
    engineScore: candidate.finalScore,
    killSwitchCount: killSwitches.length,
    gate,
  });

  const firstComp = candidateAudits[0];
  const links = buildVerificationLinks({
    platform,
    keyword: targetKeyword,
    countryIso2,
    competitorName: firstComp?.incumbentName ?? null,
    competitorDomain: extractDomainFromUrl(firstComp?.competitorUrl),
  });

  return {
    candidateId: candidate.id,
    platform,
    targetKeyword,
    autoSignals,
    manualInputs,
    gate,
    comparison,
    verificationLinks: links,
    autoRefreshedAt: savedRow?.autoRefreshedAt ?? null,
    updatedAt: savedRow?.updatedAt ?? null,
  };
}

/**
 * GET /api/scans/[scanId]/feasibility
 * Returns computed Zero-Cost 3-of-4 Feasibility Gate state for all Top-5 candidates in a scan.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ scanId: string }> }
) {
  try {
    const { scanId } = await context.params;
    const url = new URL(request.url);
    const shareToken = url.searchParams.get("share");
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
        { error: access.reason || "Forbidden" },
        { status: 403 }
      );
    }

    const [candidates, savedGates, allEvidence, allAudits] = await Promise.all([
      db.select().from(top5Candidates).where(eq(top5Candidates.scanId, scanId)),
      db.select().from(feasibilityGates).where(eq(feasibilityGates.scanId, scanId)),
      db.select().from(evidenceItems).where(eq(evidenceItems.scanId, scanId)),
      db.select().from(competitorAudits),
    ]);

    const pack = COUNTRY_PACK_SEEDS[scan.countryCode.toUpperCase()];
    const countryIso2 = pack?.iso2 ?? scan.countryCode.toUpperCase().slice(0, 2);
    const benchmark = getMarketCostBenchmark(scan.countryCode);

    const savedByCandidate = new Map(savedGates.map((g) => [g.candidateId, g]));
    const gatesByCandidate: Record<string, ReturnType<typeof buildGatePayloadForCandidate>> = {};

    for (const candidate of candidates) {
      const candidateEvidence = allEvidence.filter((e) => e.themeSlug === candidate.themeSlug);
      const candidateAudits = allAudits.filter((a) => a.candidateId === candidate.id);
      gatesByCandidate[candidate.id] = buildGatePayloadForCandidate({
        candidate,
        scanCountryCode: scan.countryCode,
        countryIso2,
        savedRow: savedByCandidate.get(candidate.id),
        candidateEvidence,
        candidateAudits,
        benchmarkSearchCpc: benchmark.avgSearchCpc ?? null,
      });
    }

    return NextResponse.json(
      { scanId, gatesByCandidate },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    return NextResponse.json(
      { error: sanitizePublicError(error, "Failed to load feasibility gates") },
      { status: 500 }
    );
  }
}

/**
 * POST /api/scans/[scanId]/feasibility
 * Persists manual Zero-Cost Gate verification inputs and optionally refreshes
 * live public iTunes Search API + harvested proxy signals for a candidate.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ scanId: string }> }
) {
  try {
    const { scanId } = await context.params;
    const session = await resolveWorkspaceSession(request);
    const body = await request.json().catch(() => ({}));
    const parsed = UpsertFeasibilitySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid feasibility gate payload", issues: parsed.error.flatten() },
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
        { error: access.reason || "Forbidden: read-only session cannot update feasibility gate" },
        { status: 403 }
      );
    }

    const rate = await checkRateLimit({
      db,
      bucketKey: extractClientRateKey(request, "feasibility_write", scan.workspaceId),
      maxRequests: 30,
      windowMs: 60_000,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Rate limit exceeded for feasibility updates. Please wait shortly." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const [candidate] = await db
      .select()
      .from(top5Candidates)
      .where(
        and(
          eq(top5Candidates.id, parsed.data.candidateId),
          eq(top5Candidates.scanId, scanId)
        )
      )
      .limit(1);
    if (!candidate) {
      return NextResponse.json({ error: "Candidate not found in this scan" }, { status: 404 });
    }

    const [existingRow] = await db
      .select()
      .from(feasibilityGates)
      .where(eq(feasibilityGates.candidateId, candidate.id))
      .limit(1);

    const candidatePlatforms = safeParseJson<string[]>(candidate.platformsJson, ["Web / SaaS"]);
    const platform: GatePlatform =
      parsed.data.platform ??
      (existingRow && isGatePlatform(existingRow.platform)
        ? existingRow.platform
        : defaultGatePlatform(candidatePlatforms));

    const targetKeyword =
      parsed.data.targetKeyword?.trim() ||
      existingRow?.targetKeyword?.trim() ||
      deriveSeedKeyword(candidate.themeSlug, scan.countryCode);

    const existingManual = safeParseJson<FeasibilityManualInputs>(
      existingRow?.manualInputsJson,
      {}
    );
    const mergedManual: FeasibilityManualInputs = {
      ...existingManual,
      ...(parsed.data.manualInputs ?? {}),
    };

    const pack = COUNTRY_PACK_SEEDS[scan.countryCode.toUpperCase()];
    const countryIso2 = pack?.iso2 ?? scan.countryCode.toUpperCase().slice(0, 2);
    const appStoreCc = pack?.appStoreCountryCode ?? countryIso2.toLowerCase();
    const benchmark = getMarketCostBenchmark(scan.countryCode);

    const [candidateEvidence, candidateAudits] = await Promise.all([
      db
        .select()
        .from(evidenceItems)
        .where(
          and(
            eq(evidenceItems.scanId, scanId),
            eq(evidenceItems.themeSlug, candidate.themeSlug)
          )
        ),
      db
        .select()
        .from(competitorAudits)
        .where(eq(competitorAudits.candidateId, candidate.id)),
    ]);

    const citedUrls = safeParseJson<string[]>(candidate.citedUrlsJson, []);
    const nowIso = new Date().toISOString();

    let autoSignals = safeParseJson<FeasibilityAutoSignals | null>(
      existingRow?.autoSignalsJson,
      null
    );
    let autoRefreshedAt = existingRow?.autoRefreshedAt ?? null;

    const hasClientIosApps = Array.isArray(parsed.data.clientIosApps);
    if (parsed.data.refreshAutoSignals || hasClientIosApps || !autoSignals) {
      const iosLookup = hasClientIosApps
        ? {
            status:
              parsed.data.clientIosApps!.length > 0
                ? ("ok" as const)
                : ("empty" as const),
            apps: parsed.data.clientIosApps!.map((a) => ({
              name: a.name,
              seller: a.seller ?? null,
              rating: a.rating ?? null,
              ratingCount: a.ratingCount ?? null,
              lastUpdatedIso: a.lastUpdatedIso ?? null,
              daysSinceUpdate: a.daysSinceUpdate ?? null,
              price: a.price ?? null,
              url: a.url ?? null,
              isWeak: a.isWeak,
            })),
          }
        : parsed.data.refreshAutoSignals
          ? await fetchIosTopApps({
              keyword: targetKeyword,
              appStoreCountryCode: appStoreCc,
            })
          : autoSignals
            ? {
                status: autoSignals.iosLookupStatus,
                apps: autoSignals.iosTopApps,
                error: autoSignals.iosLookupError ?? undefined,
              }
            : { status: "skipped" as const, apps: [] };

      autoSignals = computeAutoSignals({
        targetKeyword,
        countryIso2,
        citedUrls,
        candidateEvidence,
        competitorAudits: candidateAudits,
        ios: iosLookup,
        benchmarkSearchCpc: benchmark.avgSearchCpc ?? null,
        nowIso,
      });
      if (parsed.data.refreshAutoSignals || hasClientIosApps) {
        autoRefreshedAt = nowIso;
      }
    }

    const gate = evaluateZeroCostGate(platform, mergedManual, autoSignals);
    const rowValues = {
      id: existingRow?.id ?? `fg_${candidate.id}`,
      candidateId: candidate.id,
      scanId,
      workspaceId: scan.workspaceId,
      platform,
      targetKeyword,
      autoSignalsJson: JSON.stringify(autoSignals),
      manualInputsJson: JSON.stringify(mergedManual),
      gateResultJson: JSON.stringify(gate),
      gateVersion: gate.gateVersion,
      autoRefreshedAt,
      updatedAt: nowIso,
    };

    if (existingRow) {
      await db
        .update(feasibilityGates)
        .set({
          platform: rowValues.platform,
          targetKeyword: rowValues.targetKeyword,
          autoSignalsJson: rowValues.autoSignalsJson,
          manualInputsJson: rowValues.manualInputsJson,
          gateResultJson: rowValues.gateResultJson,
          gateVersion: rowValues.gateVersion,
          autoRefreshedAt: rowValues.autoRefreshedAt,
          updatedAt: rowValues.updatedAt,
        })
        .where(eq(feasibilityGates.id, existingRow.id));
    } else {
      await db.insert(feasibilityGates).values(rowValues);
    }

    await logSecurityAuditEvent(db, {
      workspaceId: scan.workspaceId,
      actorRole: session.role,
      action: parsed.data.refreshAutoSignals
        ? "feasibility_gate_refreshed"
        : "feasibility_gate_updated",
      targetId: candidate.id,
      metadata: { scanId, platform, verdict: gate.verdict, passCount: gate.passCount },
    });

    const payload = buildGatePayloadForCandidate({
      candidate,
      scanCountryCode: scan.countryCode,
      countryIso2,
      savedRow: { ...rowValues, createdAt: existingRow?.createdAt ?? nowIso },
      candidateEvidence,
      candidateAudits,
      benchmarkSearchCpc: benchmark.avgSearchCpc ?? null,
    });

    return NextResponse.json(
      { ok: true, feasibility: payload },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    return NextResponse.json(
      { error: sanitizePublicError(error, "Failed to update feasibility gate") },
      { status: 500 }
    );
  }
}
