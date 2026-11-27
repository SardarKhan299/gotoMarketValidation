import test from "node:test";
import assert from "node:assert/strict";
import { SUPPORTED_MARKETS_COUNT } from "@/lib/capabilities/constants";
import {
  ALL_CAPABILITY_MARKETS,
  BatchScanJobRequestSchema,
  getCapabilitySummary,
  isSupportedCountryCode,
  SingleScanRequestSchema,
  SUPPORTED_PLATFORMS,
  SUPPORTED_REGIONS,
} from "@/lib/capabilities/markets";
import {
  assertValidJobStatusTransition,
  isValidJobStatusTransition,
} from "@/lib/engine/jobRunner";
import {
  calculateDeterministicScore,
  SCORING_RULE_VERSION,
  SCORING_WEIGHTS,
} from "@/lib/engine/evaluateBatch";
import {
  BENCHMARK_FRESHNESS_POLICY_DAYS,
  formatIsoCurrencyAmount,
  getMarketCostBenchmark,
  isBenchmarkDateStale,
  splitPaidAndBlendedInstallCosts,
} from "@/lib/engine/marketingEconomics";
import { createFetchSession } from "@/lib/harvester/workersFetch";

test("Authoritative capability configuration covers 50 countries, regions, and platforms", () => {
  assert.equal(SUPPORTED_MARKETS_COUNT, ALL_CAPABILITY_MARKETS.length);
  assert.equal(ALL_CAPABILITY_MARKETS.length, 50);
  const summary = getCapabilitySummary({ geminiConfigured: false, serperConfigured: true });
  assert.equal(summary.totalSupportedMarkets, 50);
  assert.deepEqual(summary.tierCounts, { tier1: 16, tier2: 12, tier3: 12, tier4: 10 });
  assert.deepEqual(summary.supportedPlatforms, [...SUPPORTED_PLATFORMS]);
  assert.ok(SUPPORTED_REGIONS.includes("Europe"));
  assert.ok(SUPPORTED_REGIONS.includes("Asia-Pacific"));
  assert.equal(summary.optionalIntegrations.geminiSynthesis, false);
  assert.equal(summary.optionalIntegrations.serperGoogleSearch, true);

  assert.equal(isSupportedCountryCode("nl"), true);
  assert.equal(isSupportedCountryCode("US"), true);
  assert.equal(isSupportedCountryCode("PK"), true);
  assert.equal(isSupportedCountryCode("ZZZ"), false);
  assert.equal(isSupportedCountryCode("XX"), false);
});

test("SingleScanRequestSchema and BatchScanJobRequestSchema validate supported and reject unsupported inputs", () => {
  const validSingle = SingleScanRequestSchema.safeParse({
    countryCode: " nl ",
    platforms: ["Web / SaaS", "iOS", "Web / SaaS"],
    customTopic: "Wet DBA invoicing",
    targetCustomer: "Dutch ZZP freelancers",
    objective: "Validate compliance pain",
  });
  assert.equal(validSingle.success, true);
  if (validSingle.success) {
    assert.equal(validSingle.data.countryCode, "NL");
    assert.deepEqual(validSingle.data.platforms, ["Web / SaaS", "iOS"]);
  }

  // Reject unsupported country code
  const invalidCountry = SingleScanRequestSchema.safeParse({
    countryCode: "ZZZ",
    platforms: ["Web / SaaS"],
  });
  assert.equal(invalidCountry.success, false);

  // Reject unsupported platform
  const invalidPlatform = SingleScanRequestSchema.safeParse({
    countryCode: "NL",
    platforms: ["SmartTV"],
  });
  assert.equal(invalidPlatform.success, false);

  // Reject empty platforms
  const emptyPlatforms = SingleScanRequestSchema.safeParse({
    countryCode: "NL",
    platforms: [],
  });
  assert.equal(emptyPlatforms.success, false);

  // Reject topic exceeding max length
  const tooLongTopic = SingleScanRequestSchema.safeParse({
    countryCode: "NL",
    customTopic: "x".repeat(121),
  });
  assert.equal(tooLongTopic.success, false);

  // Batch schema allows all 50 supported countries (fixing old max(28) defect)
  const full50Batch = BatchScanJobRequestSchema.safeParse({
    countryCodes: ALL_CAPABILITY_MARKETS.map((m) => m.code),
    platforms: ["Android"],
  });
  assert.equal(full50Batch.success, true);
});

test("Currency formatting, paid/blended split, and benchmark provenance freshness work accurately", () => {
  const formattedEur = formatIsoCurrencyAmount(1500, "EUR", "en-US");
  assert.match(formattedEur, /EUR/);

  const split = splitPaidAndBlendedInstallCosts("€1,500 (Paid) • €750 (Blended w/ ASO)");
  assert.equal(split.paid, "€1,500");
  assert.equal(split.blended, "€750");

  const nlBench = getMarketCostBenchmark("NL", Date.parse("2026-11-27T00:00:00Z"));
  assert.equal(nlBench.paid1000InstallsCost, "€1,500");
  assert.equal(nlBench.blended1000InstallsCost, "€750");
  assert.equal(nlBench.provenance?.classification, "third_party_estimate");
  assert.equal(nlBench.provenance?.isStale, false);

  const staleCheck = isBenchmarkDateStale(
    "2026-01-01",
    BENCHMARK_FRESHNESS_POLICY_DAYS,
    Date.parse("2026-11-27T00:00:00Z")
  );
  assert.equal(staleCheck, true);

  const dynBench = getMarketCostBenchmark("UY");
  assert.equal(dynBench.provenance?.classification, "model_estimate");
});

test("Scoring dimensions, exact boundaries (49, 50, 70, 71), kill-switches, and missing-data floor", () => {
  const weightSum = Object.values(SCORING_WEIGHTS).reduce((a, b) => a + b, 0);
  assert.equal(weightSum, 20);

  // Minimum valid non-kill-switch score (all 2s = 40 -> No-Go)
  const allTwos = calculateDeterministicScore({
    pain: 2,
    wtp: 2,
    frequency: 2,
    whitespace: 2,
    organic: 2,
    urgency: 2,
    triggersLegalLiability: false,
  });
  assert.equal(allTwos.rawScore, 40);
  assert.equal(allTwos.finalScore, 40);
  assert.equal(allTwos.verdict, "No-Go");
  assert.equal(allTwos.ruleVersion, SCORING_RULE_VERSION);

  // Exact boundary 49 -> No-Go: (3*5)+(2*4)+(3*3)+(2*3)+(2*3)+(2*2) = 15+8+9+6+6+4 = 48; make pain=3,wtp=3,freq=2,white=2,org=2,urg=3 -> 15+12+6+6+6+6=51; let's hit exact 49:
  // pain=2(10) + wtp=3(12) + freq=3(9) + white=2(6) + org=2(6) + urg=3(6) = 49!
  const exact49 = calculateDeterministicScore({
    pain: 2,
    wtp: 3,
    frequency: 3,
    whitespace: 2,
    organic: 2,
    urgency: 3,
    triggersLegalLiability: false,
  });
  assert.equal(exact49.finalScore, 49);
  assert.equal(exact49.verdict, "No-Go");

  // Exact boundary 50 -> Tier 2 Hold: pain=3(15)+wtp=2(8)+freq=3(9)+white=2(6)+org=2(6)+urg=3(6)=50
  const exact50 = calculateDeterministicScore({
    pain: 3,
    wtp: 2,
    frequency: 3,
    whitespace: 2,
    organic: 2,
    urgency: 3,
    triggersLegalLiability: false,
  });
  assert.equal(exact50.finalScore, 50);
  assert.equal(exact50.verdict, "Tier 2 Hold");

  // Exact boundary 70 -> Tier 2 Hold (Go requires > 70): pain=4(20)+wtp=4(16)+freq=3(9)+white=3(9)+org=4(12)+urg=2(4)=70
  const exact70 = calculateDeterministicScore({
    pain: 4,
    wtp: 4,
    frequency: 3,
    whitespace: 3,
    organic: 4,
    urgency: 2,
    triggersLegalLiability: false,
  });
  assert.equal(exact70.finalScore, 70);
  assert.equal(exact70.verdict, "Tier 2 Hold");

  // Exact boundary 71 -> Tier 1 Go: pain=4(20)+wtp=3(12)+freq=4(12)+white=3(9)+org=4(12)+urg=3(6)=71
  const exact71 = calculateDeterministicScore({
    pain: 4,
    wtp: 3,
    frequency: 4,
    whitespace: 3,
    organic: 4,
    urgency: 3,
    triggersLegalLiability: false,
  });
  assert.equal(exact71.finalScore, 71);
  assert.equal(exact71.verdict, "Tier 1 Go");

  // Kill-Switch 1 precedence
  const ks1 = calculateDeterministicScore({
    pain: 5,
    wtp: 5,
    frequency: 5,
    whitespace: 5,
    organic: 1,
    urgency: 5,
    triggersLegalLiability: false,
  });
  assert.equal(ks1.rawScore, 88);
  assert.equal(ks1.finalScore, 49);
  assert.equal(ks1.verdict, "No-Go");
  assert.equal(ks1.killSwitches.length, 1);

  // Kill-Switch 2 + Kill-Switch 1 together
  const bothKs = calculateDeterministicScore({
    pain: 5,
    wtp: 5,
    frequency: 5,
    whitespace: 5,
    organic: 1,
    urgency: 5,
    triggersLegalLiability: true,
  });
  assert.equal(bothKs.finalScore, 49);
  assert.equal(bothKs.verdict, "No-Go");
  assert.equal(bothKs.killSwitches.length, 2);

  // Missing-data behavior: null / undefined / NaN never inflate to neutral 3, default to 1/5
  const missingData = calculateDeterministicScore({
    pain: undefined,
    wtp: null,
    frequency: Number.NaN,
    whitespace: 4,
    organic: 3,
    urgency: 3,
    triggersLegalLiability: false,
  });
  assert.deepEqual(missingData.missingDimensions, ["pain", "wtp", "frequency"]);
  // (1*5)+(1*4)+(1*3)+(4*3)+(3*3)+(3*2) = 5+4+3+12+9+6 = 39
  assert.equal(missingData.finalScore, 39);
  assert.equal(missingData.verdict, "No-Go");
});

test("Job state machine validates allowed transitions and rejects illegal transitions", () => {
  assert.equal(isValidJobStatusTransition("queued", "running"), true);
  assert.equal(isValidJobStatusTransition("running", "completed"), true);
  assert.equal(isValidJobStatusTransition("running", "completed_with_errors"), true);
  assert.equal(isValidJobStatusTransition("running", "cancelled"), true);
  assert.equal(isValidJobStatusTransition("failed", "queued"), true);
  assert.equal(isValidJobStatusTransition("completed_with_errors", "queued"), true);
  assert.equal(isValidJobStatusTransition("completed", "running"), false);
  assert.equal(isValidJobStatusTransition("completed", "cancelled"), false);

  assert.throws(
    () => assertValidJobStatusTransition("completed", "running"),
    /Invalid job state transition/
  );
});

test("FetchSession retries transient 503 with backoff but trips circuit breaker on repeated permanent 403s", async () => {
  const originalFetch = globalThis.fetch;
  let transientCalls = 0;
  let deadHostCalls = 0;

  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("flaky.example.com")) {
      transientCalls++;
      if (transientCalls === 1) {
        return new Response("Service Unavailable", {
          status: 503,
          headers: { "retry-after": "0" },
        });
      }
      return new Response(JSON.stringify({ recovered: true }), { status: 200 });
    }
    deadHostCalls++;
    return new Response("Forbidden", { status: 403 });
  }) as typeof fetch;

  try {
    const session = createFetchSession({
      maxRequests: 10,
      maxConcurrent: 2,
      maxRetries: 1,
      circuitBreakerThreshold: 2,
    });

    const recovered = await session.fetchJson<{ recovered: boolean }>(
      "https://flaky.example.com/data"
    );
    assert.equal(recovered?.recovered, true);
    assert.equal(transientCalls, 2);

    // 2 permanent 403s trip circuit breaker -> 3rd call is short-circuited without calling fetch
    await session.fetchText("https://dead.example.com/1");
    await session.fetchText("https://dead.example.com/2");
    await session.fetchText("https://dead.example.com/3");

    assert.equal(deadHostCalls, 2);
    assert.equal(session.getStats().circuitBroken, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
