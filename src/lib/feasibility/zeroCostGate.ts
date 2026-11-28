/**
 * Zero-Cost Product Feasibility Gate (v1.0.0)
 *
 * Implements the "3 out of 4" decision gate from the Zero-Cost Product Feasibility
 * Guide for Web, iOS, and Android. Pure + isomorphic (safe for client & server).
 *
 * Evidence policy:
 * - Manual inputs are user-entered verification figures (classified as
 *   "user-entered assumptions") and always take precedence over auto signals.
 * - Auto signals are proxies derived from free public APIs (iTunes Search API)
 *   or harvested evidence. Insufficient data yields "unknown", never a pass.
 * - This gate never modifies the v1.0.0 deterministic scoring engine; it is
 *   displayed side-by-side for calibration.
 */

export const ZERO_COST_GATE_VERSION = "1.0.0";

export const GATE_PLATFORMS = ["Web / SaaS", "iOS", "Android"] as const;
export type GatePlatform = (typeof GATE_PLATFORMS)[number];

export const GATE_THRESHOLDS = {
  webMinMonthlySearches: 2000,
  webMinTopOfPageBid: 1.0,
  webMaxGoodBounceRatePct: 40,
  iosMinSearchPopularity: 35,
  iosSweetSpotMaxPopularity: 65,
  iosEstimatedCpiMultiplier: 2,
  iosMaxWeakRating: 3.8,
  iosStaleDays: 365,
  iosMinIapMonthlyPrice: 4.99,
  forumWeakSupplyShare: 0.5,
  forumStrongSupplyShare: 0.2,
  minHostsForSupplyProxy: 4,
} as const;

export const ANDROID_MONETIZATION_SDKS = [
  "admob",
  "applovin",
  "revenuecat",
  "play_billing",
  "appsflyer",
  "facebook",
] as const;
export type AndroidMonetizationSdk = (typeof ANDROID_MONETIZATION_SDKS)[number];

/** SDKs that directly prove a revenue model (ads or paid subscriptions). */
const REVENUE_PROOF_SDKS: AndroidMonetizationSdk[] = ["admob", "applovin", "revenuecat", "play_billing"];

export interface IosAppSnapshot {
  name: string;
  seller: string | null;
  rating: number | null;
  ratingCount: number | null;
  lastUpdatedIso: string | null;
  daysSinceUpdate: number | null;
  price: string | null;
  url: string | null;
  isWeak: boolean;
}

export type AutoLookupStatus = "ok" | "empty" | "failed" | "skipped";

export interface FeasibilityAutoSignals {
  computedAt: string;
  targetKeyword: string;
  countryIso2: string;
  iosLookupStatus: AutoLookupStatus;
  iosLookupError?: string | null;
  iosTopApps: IosAppSnapshot[];
  /** true = majority of top apps weak; false = majority strong; null = insufficient data */
  iosWeakCompetitionAuto: boolean | null;
  lowStarReviewCount: number;
  topComplaintSamples: string[];
  supplyHostsChecked: number;
  forumHostShare: number | null;
  webWeakSupplyAuto: boolean | null;
  androidTitlesChecked: number;
  androidAsoGapAuto: boolean | null;
  benchmarkSearchCpc: string | null;
}

export interface FeasibilityManualInputs {
  webMonthlySearches?: number | null;
  webTopOfPageBid?: number | null;
  webSimilarwebMonthlyVisits?: number | null;
  webSimilarwebBounceRatePct?: number | null;
  webTop5WeakSupply?: boolean | null;
  webMetaAd60Days?: boolean | null;
  webClearAdvantage?: boolean | null;
  iosSearchPopularity?: number | null;
  iosSuggestedBid?: number | null;
  iosTopAppsWeak?: boolean | null;
  iosIapMonthlyPrice?: number | null;
  iosTopComplaints?: string[] | null;
  iosFixesTopComplaint?: boolean | null;
  androidAutocompletePhrases?: string[] | null;
  androidRisingTrend?: boolean | null;
  androidAsoTitleGap?: boolean | null;
  androidNewAppVelocity?: boolean | null;
  androidMonetizationSdks?: AndroidMonetizationSdk[] | null;
  androidClearAdvantage?: boolean | null;
  notes?: string | null;
}

export function estimateIosCpiFromSuggestedBid(
  suggestedBid: number | null | undefined
): number | null {
  if (typeof suggestedBid !== "number" || !Number.isFinite(suggestedBid) || suggestedBid < 0) {
    return null;
  }
  return Math.round(suggestedBid * GATE_THRESHOLDS.iosEstimatedCpiMultiplier * 100) / 100;
}

export interface WebIntentPhrase {
  suffix: "template" | "calculator" | "generator" | "tracker";
  phrase: string;
  googleUrl: string;
}

export function buildWebIntentPhrases(
  keyword: string,
  countryIso2 = "US"
): WebIntentPhrase[] {
  const clean = keyword
    .trim()
    .replace(/\b(template|calculator|generator|tracker)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  const base = clean || keyword.trim() || "saas workflow";
  const gl = (countryIso2 || "US").toLowerCase();
  const suffixes: WebIntentPhrase["suffix"][] = [
    "template",
    "calculator",
    "generator",
    "tracker",
  ];
  return suffixes.map((suffix) => {
    const phrase = `${base} ${suffix}`;
    return {
      suffix,
      phrase,
      googleUrl: `https://www.google.com/search?q=${encodeURIComponent(phrase)}&gl=${gl}&hl=en`,
    };
  });
}

export interface AndroidAlphabetQuery {
  label: string;
  query: string;
  playUrl: string;
}

export function buildAndroidAlphabetSoupQueries(
  keyword: string,
  countryIso2 = "US"
): AndroidAlphabetQuery[] {
  const base = keyword.trim() || "track";
  const gl = (countryIso2 || "US").toUpperCase();
  const variants: Array<{ label: string; query: string }> = [
    { label: `${base} a…`, query: `${base} a` },
    { label: `${base} b…`, query: `${base} b` },
    { label: `${base} c…`, query: `${base} c` },
    { label: `track ${base}`, query: `track ${base}` },
    { label: `make ${base}`, query: `make ${base}` },
    { label: `${base} app`, query: `${base} app` },
  ];
  return variants.map((v) => ({
    ...v,
    playUrl: `https://play.google.com/store/search?q=${encodeURIComponent(v.query)}&c=apps&gl=${gl}`,
  }));
}

export type GateCheckKey = "demand" | "weak_competition" | "proven_money" | "clear_advantage";
export type GateCheckStatus = "pass" | "fail" | "unknown";
export type GateCheckSource = "manual" | "auto" | "none";

export interface GateCheckResult {
  key: GateCheckKey;
  title: string;
  threshold: string;
  status: GateCheckStatus;
  source: GateCheckSource;
  evidence: string;
  warning?: string;
}

export type GateVerdict = "approved" | "rejected" | "incomplete";

export interface ZeroCostGateResult {
  gateVersion: string;
  platform: GatePlatform;
  checks: GateCheckResult[];
  passCount: number;
  failCount: number;
  unknownCount: number;
  verdict: GateVerdict;
  verdictLabel: string;
}

export type EngineVerdict = "Tier 1 Go" | "Tier 2 Hold" | "No-Go";

export type AgreementKind =
  | "aligned_go"
  | "aligned_no_go"
  | "engine_go_gate_fail"
  | "gate_pass_engine_hold"
  | "gate_pass_engine_no_go"
  | "kill_switch_override"
  | "pending_manual_checks";

export interface EngineGateComparison {
  kind: AgreementKind;
  tone: "positive" | "negative" | "caution" | "neutral";
  headline: string;
  recommendation: string;
}

export function isGatePlatform(value: unknown): value is GatePlatform {
  return typeof value === "string" && (GATE_PLATFORMS as readonly string[]).includes(value);
}

function boolCheck(
  base: Pick<GateCheckResult, "key" | "title" | "threshold">,
  manual: boolean | null | undefined,
  manualTrueEvidence: string,
  manualFalseEvidence: string,
  auto?: { value: boolean | null; trueEvidence: string; falseEvidence: string; unknownEvidence: string }
): GateCheckResult {
  if (manual === true) return { ...base, status: "pass", source: "manual", evidence: manualTrueEvidence };
  if (manual === false) return { ...base, status: "fail", source: "manual", evidence: manualFalseEvidence };
  if (auto) {
    if (auto.value === true) return { ...base, status: "pass", source: "auto", evidence: auto.trueEvidence };
    if (auto.value === false) return { ...base, status: "fail", source: "auto", evidence: auto.falseEvidence };
    return { ...base, status: "unknown", source: "none", evidence: auto.unknownEvidence };
  }
  return { ...base, status: "unknown", source: "none", evidence: "Pending manual verification." };
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

function fmtPct(share: number | null): string {
  return share === null ? "n/a" : `${Math.round(share * 100)}%`;
}

function evaluateWeb(m: FeasibilityManualInputs, a: FeasibilityAutoSignals | null): GateCheckResult[] {
  const T = GATE_THRESHOLDS;
  const demandBase = {
    key: "demand" as const,
    title: "Real Demand",
    threshold: `${T.webMinMonthlySearches.toLocaleString("en-US")}+ monthly searches (Google Keyword Planner)`,
  };
  const demand: GateCheckResult = isFiniteNumber(m.webMonthlySearches)
    ? {
        ...demandBase,
        status: m.webMonthlySearches >= T.webMinMonthlySearches ? "pass" : "fail",
        source: "manual",
        evidence: `${m.webMonthlySearches.toLocaleString("en-US")} monthly searches recorded.`,
      }
    : { ...demandBase, status: "unknown", source: "none", evidence: "Enter monthly search volume from Keyword Planner." };

  const weak = boolCheck(
    {
      key: "weak_competition",
      title: "Weak Competition",
      threshold: "Google Top 5 dominated by forums, Reddit/Quora, or outdated sites (Similarweb bounce < 40%)",
    },
    m.webTop5WeakSupply,
    "Verified: Top 5 results are forums / outdated sites.",
    "Verified: Top 5 results are strong, well-maintained products.",
    a
      ? {
          value: a.webWeakSupplyAuto,
          trueEvidence: `Auto proxy: ${fmtPct(a.forumHostShare)} of ${a.supplyHostsChecked} harvested source hosts are forums/Q&A (not a live SERP).`,
          falseEvidence: `Auto proxy: only ${fmtPct(a.forumHostShare)} of ${a.supplyHostsChecked} harvested hosts are forums — supply looks served (not a live SERP).`,
          unknownEvidence: `Insufficient harvested hosts (${a.supplyHostsChecked}) for a supply proxy — verify the live Google Top 5.`,
        }
      : undefined
  );
  if (isFiniteNumber(m.webSimilarwebBounceRatePct) || isFiniteNumber(m.webSimilarwebMonthlyVisits)) {
    const swParts: string[] = [];
    if (isFiniteNumber(m.webSimilarwebMonthlyVisits)) {
      swParts.push(`${m.webSimilarwebMonthlyVisits.toLocaleString("en-US")} monthly visits`);
    }
    if (isFiniteNumber(m.webSimilarwebBounceRatePct)) {
      const goodBounce = m.webSimilarwebBounceRatePct < T.webMaxGoodBounceRatePct;
      swParts.push(
        `bounce ${m.webSimilarwebBounceRatePct}% (${goodBounce ? "< 40% confirms strong user satisfaction" : ">= 40% high bounce"})`
      );
      if (!goodBounce && !weak.warning) {
        weak.warning = `Similarweb bounce rate ${m.webSimilarwebBounceRatePct}% is >= ${T.webMaxGoodBounceRatePct}% — check whether users actually like the #1 solution.`;
      }
    }
    weak.evidence = `${weak.evidence} Similarweb #1: ${swParts.join(", ")}.`;
  }

  const moneyBase = {
    key: "proven_money" as const,
    title: "Proven Money",
    threshold: `Top-of-page CPC bid ≥ $${T.webMinTopOfPageBid.toFixed(2)} (or competitor ads running 60+ days)`,
  };
  let money: GateCheckResult;
  if (isFiniteNumber(m.webTopOfPageBid) && m.webTopOfPageBid >= T.webMinTopOfPageBid) {
    money = { ...moneyBase, status: "pass", source: "manual", evidence: `Top-of-page bid $${m.webTopOfPageBid.toFixed(2)} recorded.` };
  } else if (m.webMetaAd60Days === true) {
    money = {
      ...moneyBase,
      status: "pass",
      source: "manual",
      evidence: "Verified: a competitor has run the same Meta ad for 60+ days.",
      warning: isFiniteNumber(m.webTopOfPageBid)
        ? `CPC bid $${m.webTopOfPageBid.toFixed(2)} is below threshold; passing on ad-longevity proof.`
        : undefined,
    };
  } else if (isFiniteNumber(m.webTopOfPageBid)) {
    money = { ...moneyBase, status: "fail", source: "manual", evidence: `Top-of-page bid $${m.webTopOfPageBid.toFixed(2)} is below $${T.webMinTopOfPageBid.toFixed(2)}.` };
  } else if (m.webMetaAd60Days === false) {
    money = { ...moneyBase, status: "fail", source: "manual", evidence: "No long-running competitor ads found; CPC not recorded." };
  } else {
    money = {
      ...moneyBase,
      status: "unknown",
      source: "none",
      evidence: a?.benchmarkSearchCpc
        ? `Planning benchmark CPC ${a.benchmarkSearchCpc} (estimate, not proof). Record the real Keyword Planner bid.`
        : "Record the Keyword Planner top-of-page bid.",
    };
  }

  const advantage = boolCheck(
    { key: "clear_advantage", title: "Clear Advantage", threshold: "Faster / cleaner than the #1 ranking site" },
    m.webClearAdvantage,
    "Confirmed: clear advantage over the #1 site.",
    "No clear advantage over the #1 site identified."
  );
  return [demand, weak, money, advantage];
}

function evaluateIos(m: FeasibilityManualInputs, a: FeasibilityAutoSignals | null): GateCheckResult[] {
  const T = GATE_THRESHOLDS;
  const demandBase = {
    key: "demand" as const,
    title: "Real Demand",
    threshold: `Apple Search Ads popularity ≥ ${T.iosMinSearchPopularity} (sweet spot ${T.iosMinSearchPopularity}–${T.iosSweetSpotMaxPopularity})`,
  };
  const estCpi = estimateIosCpiFromSuggestedBid(m.iosSuggestedBid);
  let demand: GateCheckResult;
  if (isFiniteNumber(m.iosSearchPopularity)) {
    const pop = m.iosSearchPopularity;
    demand = {
      ...demandBase,
      status: pop >= T.iosMinSearchPopularity ? "pass" : "fail",
      source: "manual",
      evidence: `Search popularity ${pop} recorded.${
        estCpi !== null
          ? ` Estimated CPI: $${estCpi.toFixed(2)} (Suggested Bid $${m.iosSuggestedBid!.toFixed(2)} × 2).`
          : ""
      }`,
      warning:
        pop > T.iosSweetSpotMaxPopularity
          ? "Above 65: high demand but likely contested by major studios."
          : undefined,
    };
  } else {
    demand = {
      ...demandBase,
      status: "unknown",
      source: "none",
      evidence:
        estCpi !== null
          ? `Estimated CPI: $${estCpi.toFixed(2)} (Suggested Bid $${m.iosSuggestedBid!.toFixed(2)} × 2). Enter Search Popularity from Apple Search Ads.`
          : "Enter Search Popularity from an Apple Search Ads draft campaign.",
    };
  }

  const weakAppCount = a ? a.iosTopApps.filter((x) => x.isWeak).length : 0;
  const weak = boolCheck(
    {
      key: "weak_competition",
      title: "Weak Competition",
      threshold: `Top apps rated < ${T.iosMaxWeakRating}★ or not updated in ${T.iosStaleDays}+ days`,
    },
    m.iosTopAppsWeak,
    "Verified: top apps are low-rated or neglected.",
    "Verified: top apps are well-rated and actively maintained.",
    a
      ? {
          value: a.iosWeakCompetitionAuto,
          trueEvidence: `iTunes Search API: ${weakAppCount} of ${a.iosTopApps.length} top apps are < ${T.iosMaxWeakRating}★ or stale ${T.iosStaleDays}+ days.`,
          falseEvidence: `iTunes Search API: only ${weakAppCount} of ${a.iosTopApps.length} top apps are weak — incumbents look healthy.`,
          unknownEvidence:
            a.iosLookupStatus === "failed"
              ? "iTunes Search API lookup failed — refresh or verify manually."
              : a.iosLookupStatus === "skipped"
                ? "Auto lookup not yet run — click Refresh auto signals."
                : `Not enough App Store results (${a.iosTopApps.length}) — verify manually.`,
        }
      : undefined
  );

  const moneyBase = {
    key: "proven_money" as const,
    title: "Proven Money",
    threshold: `Competitors charge ≥ $${T.iosMinIapMonthlyPrice}/month in-app (Appfigures)`,
  };
  const money: GateCheckResult = isFiniteNumber(m.iosIapMonthlyPrice)
    ? {
        ...moneyBase,
        status: m.iosIapMonthlyPrice >= T.iosMinIapMonthlyPrice ? "pass" : "fail",
        source: "manual",
        evidence: `Competitor IAP $${m.iosIapMonthlyPrice.toFixed(2)}/month recorded.`,
      }
    : { ...moneyBase, status: "unknown", source: "none", evidence: "Record the competitor in-app subscription price (Appfigures / App Store listing)." };

  const advantage = boolCheck(
    { key: "clear_advantage", title: "Clear Advantage", threshold: "Fixes the #1 complaint from 1★–2★ reviews" },
    m.iosFixesTopComplaint,
    "Confirmed: product fixes the #1 recurring complaint.",
    "Product does not address the #1 recurring complaint.",
  );
  if (advantage.status === "unknown" && a && a.lowStarReviewCount > 0) {
    advantage.evidence = `${a.lowStarReviewCount} low-star review signal(s) harvested — confirm your product fixes the top complaint.`;
  }
  return [demand, weak, money, advantage];
}

function evaluateAndroid(m: FeasibilityManualInputs, a: FeasibilityAutoSignals | null): GateCheckResult[] {
  const demand = boolCheck(
    { key: "demand", title: "Real Demand", threshold: "Play Store autocomplete hit + rising 12-month Google Trends slope" },
    m.androidRisingTrend,
    "Verified: autocomplete match with rising 12-month trend.",
    "Verified: flat or declining 12-month trend."
  );

  const manualWeakAndroid: boolean | null | undefined =
    m.androidNewAppVelocity === true || m.androidAsoTitleGap === true
      ? true
      : m.androidNewAppVelocity === false || m.androidAsoTitleGap === false
        ? false
        : null;

  const weak = boolCheck(
    {
      key: "weak_competition",
      title: "Weak Competition",
      threshold: "New apps (< 6 months) hitting 10k+ downloads, or Play Store title/short-desc ASO gap",
    },
    manualWeakAndroid,
    m.androidNewAppVelocity === true && m.androidAsoTitleGap === true
      ? "Verified: young apps (< 6 mos) hitting 10k+ downloads AND top apps miss target phrase in title/short description."
      : m.androidNewAppVelocity === true
        ? "Verified: young apps (< 6 months) already at 10k+ downloads (AppBrain)."
        : "Verified: top-ranking Google Play apps omit the target phrase in their title/short description (ASO gap).",
    "Verified: incumbents are entrenched and already target the keyword in Play Store metadata.",
    a
      ? {
          value: a.androidAsoGapAuto,
          trueEvidence: `ASO gap: none of ${a.androidTitlesChecked} audited Android competitor titles contain "${a.targetKeyword}".`,
          falseEvidence: `No ASO gap: audited Android competitor titles already target "${a.targetKeyword}".`,
          unknownEvidence: `Not enough audited Android competitor titles (${a.androidTitlesChecked}) — check AppBrain velocity or Play titles manually.`,
        }
      : undefined
  );

  const moneyBase = {
    key: "proven_money" as const,
    title: "Proven Money",
    threshold: "Competitors ship AdMob / AppLovin / RevenueCat / Play Billing SDKs (AppBrain)",
  };
  let money: GateCheckResult;
  const sdks = m.androidMonetizationSdks;
  if (Array.isArray(sdks)) {
    const revenueSdks = sdks.filter((s) => REVENUE_PROOF_SDKS.includes(s));
    const uaSdks = sdks.filter((s) => s === "appsflyer" || s === "facebook");
    money =
      revenueSdks.length > 0
        ? {
            ...moneyBase,
            status: "pass",
            source: "manual",
            evidence: `Revenue SDKs detected: ${revenueSdks.join(", ")}${uaSdks.length ? ` (+ paid UA: ${uaSdks.join(", ")})` : ""}.`,
          }
        : {
            ...moneyBase,
            status: "fail",
            source: "manual",
            evidence: uaSdks.length
              ? `Only attribution SDKs (${uaSdks.join(", ")}) found — no direct revenue SDK.`
              : "No monetization SDKs found on competitors.",
          };
  } else {
    money = { ...moneyBase, status: "unknown", source: "none", evidence: "Inspect competitor Libraries/SDKs on AppBrain." };
  }

  const advantage = boolCheck(
    { key: "clear_advantage", title: "Clear Advantage", threshold: "Simpler, faster, or better localized than incumbents" },
    m.androidClearAdvantage,
    "Confirmed: simpler / faster / better localized.",
    "No clear differentiation identified."
  );
  return [demand, weak, money, advantage];
}

export function evaluateZeroCostGate(
  platform: GatePlatform,
  manualInputs: FeasibilityManualInputs | null | undefined,
  autoSignals: FeasibilityAutoSignals | null | undefined
): ZeroCostGateResult {
  const m = manualInputs ?? {};
  const a = autoSignals ?? null;
  const checks =
    platform === "iOS" ? evaluateIos(m, a) : platform === "Android" ? evaluateAndroid(m, a) : evaluateWeb(m, a);

  const passCount = checks.filter((c) => c.status === "pass").length;
  const failCount = checks.filter((c) => c.status === "fail").length;
  const unknownCount = checks.filter((c) => c.status === "unknown").length;

  let verdict: GateVerdict;
  if (passCount >= 3) verdict = "approved";
  else if (passCount + unknownCount < 3) verdict = "rejected";
  else verdict = "incomplete";

  const verdictLabel =
    verdict === "approved"
      ? `Approved for build (${passCount}/4)`
      : verdict === "rejected"
        ? `Rejected (${passCount}/4 — cannot reach 3/4)`
        : `Incomplete (${passCount}/4 passed, ${unknownCount} pending)`;

  return {
    gateVersion: ZERO_COST_GATE_VERSION,
    platform,
    checks,
    passCount,
    failCount,
    unknownCount,
    verdict,
    verdictLabel,
  };
}

export function compareEngineWithGate(options: {
  engineVerdict: EngineVerdict;
  engineScore: number;
  killSwitchCount: number;
  gate: ZeroCostGateResult;
}): EngineGateComparison {
  const { engineVerdict, engineScore, killSwitchCount, gate } = options;
  const engineLabel = `Engine: ${engineVerdict} (${engineScore}/100)`;
  const gateLabel = `Zero-Cost Gate: ${gate.passCount}/4`;

  if (killSwitchCount > 0 && gate.verdict === "approved") {
    return {
      kind: "kill_switch_override",
      tone: "negative",
      headline: `${engineLabel} · ${gateLabel} — Kill-switch overrides`,
      recommendation:
        "The gate passes, but an engine kill-switch (organic viability or legal liability) fired. Kill-switches take precedence — resolve the risk before building.",
    };
  }
  if (gate.verdict === "incomplete") {
    return {
      kind: "pending_manual_checks",
      tone: "neutral",
      headline: `${engineLabel} · ${gateLabel} — Verification pending`,
      recommendation: `Complete the ${gate.unknownCount} pending check(s) with the free tools linked below to calibrate the engine verdict.`,
    };
  }
  if (engineVerdict === "Tier 1 Go" && gate.verdict === "approved") {
    return {
      kind: "aligned_go",
      tone: "positive",
      headline: `${engineLabel} · ${gateLabel} — High-confidence build`,
      recommendation: "Both methods agree. Proceed to the Gate 2 pilot page / smoke test before writing MVP code.",
    };
  }
  if (engineVerdict === "Tier 1 Go" && gate.verdict === "rejected") {
    return {
      kind: "engine_go_gate_fail",
      tone: "caution",
      headline: `${engineLabel} · ${gateLabel} — Investigate mismatch`,
      recommendation:
        "Evidence shows pain, but external demand or monetization proof is weak. Re-check keyword volume and competitor pricing before building.",
    };
  }
  if (engineVerdict === "Tier 2 Hold" && gate.verdict === "approved") {
    return {
      kind: "gate_pass_engine_hold",
      tone: "caution",
      headline: `${engineLabel} · ${gateLabel} — Gate stronger than engine`,
      recommendation:
        "Market signals are strong but harvested evidence is thin. Consider a deeper re-scan (add platforms or a Serper key) before committing.",
    };
  }
  if (engineVerdict === "No-Go" && gate.verdict === "approved") {
    return {
      kind: "gate_pass_engine_no_go",
      tone: "caution",
      headline: `${engineLabel} · ${gateLabel} — Conflicting signals`,
      recommendation:
        "The gate passes while the engine scores No-Go. Review the engine's low-scoring dimensions before overriding.",
    };
  }
  return {
    kind: "aligned_no_go",
    tone: "negative",
    headline: `${engineLabel} · ${gateLabel} — Do not build yet`,
    recommendation: "Neither method supports building. Park this idea or reframe the problem and re-scan.",
  };
}

export interface VerificationLink {
  id: string;
  label: string;
  tool: string;
  url: string;
  checks: GateCheckKey[];
  note: string;
}

export function buildVerificationLinks(options: {
  platform: GatePlatform;
  keyword: string;
  countryIso2: string;
  competitorName?: string | null;
  competitorDomain?: string | null;
}): VerificationLink[] {
  const kw = encodeURIComponent(options.keyword.trim());
  const iso = (options.countryIso2 || "US").toUpperCase();
  const isoLower = iso.toLowerCase();
  const adQuery = encodeURIComponent((options.competitorName || options.keyword).trim());

  const trends: VerificationLink = {
    id: "google_trends",
    label: "12-month trend",
    tool: "Google Trends",
    url: `https://trends.google.com/trends/explore?date=today%2012-m&geo=${iso}&q=${kw}`,
    checks: ["demand"],
    note: "Look for an upward slope over the past 12 months.",
  };

  if (options.platform === "Web / SaaS") {
    return [
      {
        id: "keyword_planner",
        label: "Monthly searches & top-of-page bid",
        tool: "Google Keyword Planner",
        url: "https://ads.google.com/aw/keywordplanner/home",
        checks: ["demand", "proven_money"],
        note: `100% Free — click "Create an account without a campaign" during signup to skip credit card. Search "${options.keyword}" + template / calculator / generator / tracker (need 2,000+ searches & $1.00+ bid).`,
      },
      {
        id: "google_serp",
        label: "Top 5 results",
        tool: "Google Search",
        url: `https://www.google.com/search?q=${kw}&gl=${isoLower}&hl=en`,
        checks: ["weak_competition"],
        note: "Green light if Reddit/Quora threads or outdated sites dominate.",
      },
      {
        id: "similarweb",
        label: "#1 site traffic & bounce rate",
        tool: "Similarweb",
        url: options.competitorDomain
          ? `https://www.similarweb.com/website/${encodeURIComponent(options.competitorDomain)}/`
          : "https://www.similarweb.com/",
        checks: ["weak_competition", "clear_advantage"],
        note: "High visits with bounce rate < 40% confirms demand.",
      },
      {
        id: "meta_ad_library",
        label: "Ads running 60+ days",
        tool: "Meta Ad Library",
        url: `https://www.facebook.com/ads/library/?active_status=all&ad_type=all&country=${iso}&q=${adQuery}&search_type=keyword_unordered`,
        checks: ["proven_money"],
        note: "The same ad running 60+ days signals a profitable angle.",
      },
      trends,
    ];
  }

  if (options.platform === "iOS") {
    return [
      {
        id: "apple_search_ads",
        label: "Search popularity & suggested bid",
        tool: "Apple Search Ads",
        url: "https://searchads.apple.com/",
        checks: ["demand"],
        note: "Draft campaign (no spend). Target popularity 35–65; CPI ≈ suggested bid × 2.",
      },
      {
        id: "appfigures",
        label: "Ratings, last update & IAP pricing",
        tool: "Appfigures",
        url: "https://appfigures.com/",
        checks: ["weak_competition", "proven_money"],
        note: "Top 5 under 3.8★ or stale 1+ year, with IAP ≥ $4.99/month.",
      },
      {
        id: "appfollow",
        label: "1★–2★ complaint mining",
        tool: "AppFollow",
        url: "https://appfollow.io/",
        checks: ["clear_advantage"],
        note: "Find the top 3 recurring complaints to fix.",
      },
      trends,
    ];
  }

  return [
    {
      id: "play_search",
      label: "Autocomplete (alphabet-soup method)",
      tool: "Google Play Search",
      url: `https://play.google.com/store/search?q=${kw}&c=apps&gl=${iso}`,
      checks: ["demand", "weak_competition"],
      note: `Type "${options.keyword} a…", "${options.keyword} b…" to surface high-volume queries; check titles for ASO gaps.`,
    },
    trends,
    {
      id: "appbrain",
      label: "App velocity & SDK libraries",
      tool: "AppBrain",
      url: `https://www.appbrain.com/search?q=${kw}`,
      checks: ["weak_competition", "proven_money"],
      note: "Apps < 6 months old with 10k+ downloads; inspect AdMob / RevenueCat / AppsFlyer SDKs.",
    },
  ];
}

/** Derive a human-readable seed keyword from a candidate theme slug (e.g. "nl-vat-e-invoicing" -> "vat e invoicing"). */
export function deriveSeedKeyword(themeSlug: string, countryCode: string): string {
  const cc = countryCode.toLowerCase();
  const words = themeSlug
    .toLowerCase()
    .split(/[-_\s]+/)
    .filter((w) => w && w !== cc && !/^\d+[a-z]?$/.test(w));
  return words.slice(0, 5).join(" ").trim() || themeSlug;
}

export function defaultGatePlatform(candidatePlatforms: string[]): GatePlatform {
  for (const p of candidatePlatforms) {
    if (isGatePlatform(p)) return p;
  }
  return "Web / SaaS";
}

export interface FeasibilityExportEntry {
  rank: number;
  problemTitle: string;
  platform: GatePlatform;
  targetKeyword: string;
  engineVerdict: EngineVerdict;
  engineScore: number;
  gate: ZeroCostGateResult;
  comparison: EngineGateComparison;
  manualInputs: FeasibilityManualInputs;
}

export function formatFeasibilityMarkdownSection(
  entries: FeasibilityExportEntry[]
): string {
  if (entries.length === 0) return "";
  const lines: string[] = [
    "",
    "---",
    "",
    "## Zero-Cost 3-of-4 Product Feasibility Gate Calibration",
    "",
    "| Rank | Candidate | Platform | Keyword | Engine Verdict | 3-of-4 Gate | Alignment |",
    "| :--- | :--- | :--- | :--- | :--- | :--- | :--- |",
  ];

  for (const e of entries) {
    const cleanTitle = e.problemTitle.replace(/\|/g, "/");
    const cleanKw = e.targetKeyword.replace(/\|/g, "/");
    lines.push(
      `| #${e.rank} | ${cleanTitle} | ${e.platform} | \`${cleanKw}\` | ${e.engineVerdict} (${e.engineScore}/100) | ${e.gate.verdictLabel} | ${e.comparison.headline.split(" — ")[1] ?? e.comparison.kind} |`
    );
  }

  for (const e of entries) {
    const m = e.manualInputs;
    const estCpi = estimateIosCpiFromSuggestedBid(m.iosSuggestedBid);
    const details: string[] = [];
    if (isFiniteNumber(m.webMonthlySearches)) {
      details.push(`Keyword Planner: ${m.webMonthlySearches.toLocaleString("en-US")}/mo`);
    }
    if (isFiniteNumber(m.webTopOfPageBid)) {
      details.push(`Top-of-Page CPC: $${m.webTopOfPageBid.toFixed(2)}`);
    }
    if (isFiniteNumber(m.webSimilarwebMonthlyVisits)) {
      details.push(`Similarweb Visits: ${m.webSimilarwebMonthlyVisits.toLocaleString("en-US")}/mo`);
    }
    if (isFiniteNumber(m.webSimilarwebBounceRatePct)) {
      details.push(`Similarweb Bounce: ${m.webSimilarwebBounceRatePct}%`);
    }
    if (isFiniteNumber(m.iosSearchPopularity)) {
      details.push(`Apple Search Popularity: ${m.iosSearchPopularity}`);
    }
    if (estCpi !== null) {
      details.push(`Estimated iOS CPI (Bid × 2): $${estCpi.toFixed(2)}`);
    }
    if (isFiniteNumber(m.iosIapMonthlyPrice)) {
      details.push(`Competitor IAP: $${m.iosIapMonthlyPrice.toFixed(2)}/mo`);
    }
    if (Array.isArray(m.androidMonetizationSdks) && m.androidMonetizationSdks.length > 0) {
      details.push(`AppBrain SDKs: ${m.androidMonetizationSdks.join(", ")}`);
    }
    const complaints = (m.iosTopComplaints ?? []).filter((c) => c.trim().length > 0);
    const phrases = (m.androidAutocompletePhrases ?? []).filter((p) => p.trim().length > 0);

    if (details.length > 0 || complaints.length > 0 || phrases.length > 0 || m.notes) {
      lines.push("", `### Rank #${e.rank} — ${e.problemTitle} (${e.platform})`);
      if (details.length > 0) lines.push(`- **Observed Metrics:** ${details.join(" · ")}`);
      if (complaints.length > 0) {
        lines.push(`- **Top 1★–2★ Complaints to Fix:** ${complaints.map((c, i) => `(${i + 1}) ${c}`).join(" | ")}`);
      }
      if (phrases.length > 0) {
        lines.push(`- **Play Store Autocomplete Phrases:** ${phrases.join(", ")}`);
      }
      if (m.notes) lines.push(`- **Notes:** ${m.notes}`);
    }
  }

  return lines.join("\n") + "\n";
}

function csvCell(val: string | number | null | undefined): string {
  const s = val === null || val === undefined ? "" : String(val);
  return `"${s.replace(/"/g, '""')}"`;
}

export function formatFeasibilityCsvSection(entries: FeasibilityExportEntry[]): string {
  if (entries.length === 0) return "";
  const lines: string[] = [
    "",
    "# ZERO_COST_FEASIBILITY_GATE_V1",
    [
      "Rank",
      "ProblemTitle",
      "Platform",
      "TargetKeyword",
      "EngineVerdict",
      "EngineScore",
      "GateVerdict",
      "GatePassCount",
      "Alignment",
      "EstimatedIosCpi",
      "SimilarwebBouncePct",
      "TopComplaints",
    ].join(","),
  ];

  for (const e of entries) {
    const estCpi = estimateIosCpiFromSuggestedBid(e.manualInputs.iosSuggestedBid);
    const complaints = (e.manualInputs.iosTopComplaints ?? [])
      .filter((c) => c.trim().length > 0)
      .join(" | ");
    lines.push(
      [
        csvCell(e.rank),
        csvCell(e.problemTitle),
        csvCell(e.platform),
        csvCell(e.targetKeyword),
        csvCell(e.engineVerdict),
        csvCell(e.engineScore),
        csvCell(e.gate.verdict),
        csvCell(`${e.gate.passCount}/4`),
        csvCell(e.comparison.kind),
        csvCell(estCpi !== null ? `$${estCpi.toFixed(2)}` : ""),
        csvCell(
          isFiniteNumber(e.manualInputs.webSimilarwebBounceRatePct)
            ? `${e.manualInputs.webSimilarwebBounceRatePct}%`
            : ""
        ),
        csvCell(complaints),
      ].join(",")
    );
  }
  return lines.join("\n") + "\n";
}
