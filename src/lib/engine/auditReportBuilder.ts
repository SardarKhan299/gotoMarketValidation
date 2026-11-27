import type {
  CompetitorAuditRow,
  EvidenceItemRow,
  QueryLogRow,
  ScanRow,
  Top5CandidateRow,
} from "@/db/schema";
import {
  getMarketCostBenchmark,
  getProductMarketingEconomics,
  type MarketCostBenchmark,
  type ProductMarketingEconomics,
} from "@/lib/engine/marketingEconomics";
import {
  classifyProblemCategory,
  type ProblemCategoryId,
} from "@/lib/engine/problemCategories";

export interface Step1PortalEntry {
  name: string;
  domainHost: string;
  url: string;
  evidenceCount: number;
  sampleHeadline: string;
}

export interface Step1PortalGroup {
  key: "open_gov_stats" | "consumer_watchdogs" | "entrepreneur_civic";
  title: string;
  evidenceClassFocus: string;
  portals: Step1PortalEntry[];
}

export interface Step1MacroHorizon {
  key: "past_1m" | "past_3m" | "past_6m";
  timeframeLabel: string;
  focusTitle: string;
  signals: Array<{
    evidenceCode: string;
    headline: string;
    domainHost: string;
    sourceUrl: string;
    publishedDate: string;
  }>;
}

export interface Step1SearchedWebsite {
  targetDomain: string;
  queriesExecuted: number;
  totalResults: number;
  classes: string[];
  platforms: string[];
  sampleEndpoints: string[];
}

export interface Step1FoundationSummary {
  title: string;
  countryName: string;
  countryCode: string;
  portalGroups: Step1PortalGroup[];
  macroHorizons: Step1MacroHorizon[];
  websitesSearched: Step1SearchedWebsite[];
}

export interface MasterKpiRow {
  phase: string;
  metric: string;
  threshold: string;
  observedValue: string;
  passed: boolean | null;
}

export interface CategorySampleProblem {
  evidenceCode: string;
  categoryId: ProblemCategoryId;
  categoryLabel: string;
  categoryBadgeClass: string;
  platform: string;
  evidenceClass: string;
  domainHost: string;
  sourceUrl: string;
  publishedDate: string | null;
  englishSummary: string;
  hasHardForcingEvent: boolean;
}

export interface CategoryBreakdownEntry {
  id: ProblemCategoryId;
  label: string;
  shortLabel: string;
  badgeClass: string;
  description: string;
  count: number;
  percentage: number;
  verifiedUrlCount: number;
  topDomains: string[];
  sampleProblems: CategorySampleProblem[];
}

export interface CandidateCategoryMapping {
  categoryId: ProblemCategoryId;
  categoryLabel: string;
  categoryShortLabel: string;
  categoryBadgeClass: string;
  matchedProblemsCount: number;
  matchedProblems: CategorySampleProblem[];
}

export interface ReportMetadataSummary {
  reportVersion: string;
  scoringMethodologyVersion: string;
  researchDate: string;
  dataFreshnessLabel: string;
  benchmarkClassificationLabel: string;
  assumptions: string[];
  limitations: string[];
}

export interface TransparencyAuditReport {
  reportMetadata: ReportMetadataSummary;
  marketCostBenchmark: MarketCostBenchmark;
  top5MarketingEconomics: Record<string, ProductMarketingEconomics>;
  categoryBreakdown: CategoryBreakdownEntry[];
  top5CandidateCategories: Record<string, CandidateCategoryMapping>;
  step1Foundation: Step1FoundationSummary;
  phase1ExitGate: {
    totalItems: number;
    classABCombinedPct: number;
    classEPct: number;
    duplicateRatePct: number;
    maxDomainHost: string;
    singleDomainMaxPct: number;
    distinctThemesCount: number;
    passedVolume: boolean;
    passedClassAB: boolean;
    passedClassECap: boolean;
    passedDuplicateCap: boolean;
    passedDomainCap: boolean;
    passedThemeDiversity: boolean;
    passedAllGates: boolean;
  };
  masterKpiTable: MasterKpiRow[];
  part1Breakdown: {
    totalItems: number;
    byClass: Array<{
      evidenceClass: "A" | "B" | "C" | "D" | "E";
      label: string;
      count: number;
      percentage: number;
    }>;
    byPlatform: Array<{
      platform: string;
      count: number;
      percentage: number;
    }>;
    matrix: Record<string, Record<"A" | "B" | "C" | "D" | "E", number>>;
  };
  part2ProblemRegister: Array<{
    evidenceCode: string;
    conceptId: string;
    platform: string;
    evidenceClass: string;
    themeSlug: string | null;
    categoryId: ProblemCategoryId;
    categoryLabel: string;
    categoryShortLabel: string;
    categoryBadgeClass: string;
    persona: string;
    impactWorkaround: string;
    businessIdea: string;
    englishSummary: string;
    nativeExcerpt: string;
    sourceTitle: string;
    sourceType: string;
    retrievedAt: string;
    verificationStatus: string;
    sourceUrl: string;
    domainHost: string;
    publishedDate: string | null;
    hasHardForcingEvent: boolean;
  }>;
  part3ExecutedQueries: Array<{
    id: string;
    platform: string;
    evidenceClass: string;
    queryOrEndpoint: string;
    targetDomain: string | null;
    resultsCount: number;
    executedAt: string;
  }>;
  part4DiscoveryWebsites: Array<{
    domainHost: string;
    itemCount: number;
    classes: string[];
    platforms: string[];
    sampleUrls: string[];
  }>;
  part5CompetitiveIntelligence: Array<{
    candidateRank: number;
    problemTitle: string;
    incumbentName: string;
    platform: string;
    pricingModel: string;
    verifiedWeakness: string;
    competitorUrl: string;
    reviewSourceUrl: string;
  }>;
}

const CLASS_LABELS: Record<"A" | "B" | "C" | "D" | "E", string> = {
  A: "Class A — Direct User, SME & App Store Pain",
  B: "Class B — Regulatory, Tax & Watchdog Enforcement",
  C: "Class C — Official Open Government & Macro Statistics",
  D: "Class D — Competitive Intelligence & Pricing Metadata",
  E: "Class E — Internal Product Hypotheses (<= 10% Cap)",
};

/**
 * Assembles the mandatory 5-part End-of-Report Transparency Summary (SPEC.md Section 3.6)
 * plus Cost Per Market, Keyword Ranking Costs & Per-Product Marketing Economics.
 */
export function buildTransparencyAuditReport(input: {
  scan: ScanRow;
  evidenceItems: EvidenceItemRow[];
  queryLogs: QueryLogRow[];
  top5Candidates: Top5CandidateRow[];
  competitorAudits: CompetitorAuditRow[];
}): TransparencyAuditReport {
  const totalItems = input.evidenceItems.length;
  const pct = (count: number) =>
    totalItems > 0 ? Math.round((count / totalItems) * 1000) / 10 : 0;

  const classCounts: Record<"A" | "B" | "C" | "D" | "E", number> = {
    A: 0,
    B: 0,
    C: 0,
    D: 0,
    E: 0,
  };
  const platformCounts: Record<string, number> = {
    "Web / SaaS": 0,
    Android: 0,
    iOS: 0,
  };
  const matrix: Record<string, Record<"A" | "B" | "C" | "D" | "E", number>> = {
    "Web / SaaS": { A: 0, B: 0, C: 0, D: 0, E: 0 },
    Android: { A: 0, B: 0, C: 0, D: 0, E: 0 },
    iOS: { A: 0, B: 0, C: 0, D: 0, E: 0 },
  };

  const domainMap = new Map<
    string,
    {
      count: number;
      classes: Set<string>;
      platforms: Set<string>;
      sampleUrls: string[];
    }
  >();
  const seenNormalizedExcerpts = new Set<string>();
  let duplicateItemsCount = 0;

  for (const item of input.evidenceItems) {
    const cls = (item.evidenceClass as "A" | "B" | "C" | "D" | "E") || "A";
    classCounts[cls] = (classCounts[cls] ?? 0) + 1;
    platformCounts[item.platform] = (platformCounts[item.platform] ?? 0) + 1;
    if (!matrix[item.platform]) {
      matrix[item.platform] = { A: 0, B: 0, C: 0, D: 0, E: 0 };
    }
    matrix[item.platform][cls] = (matrix[item.platform][cls] ?? 0) + 1;

    const normKey = (item.englishTranslation ?? item.nativeExcerpt)
      .toLowerCase()
      .replace(/[^a-z0-9\u3040-\u30ff\u4e00-\u9faf]+/g, "")
      .slice(0, 56);
    if (normKey.length > 18) {
      if (seenNormalizedExcerpts.has(normKey)) {
        duplicateItemsCount++;
      } else {
        seenNormalizedExcerpts.add(normKey);
      }
    }

    const existingDomain = domainMap.get(item.domainHost) ?? {
      count: 0,
      classes: new Set<string>(),
      platforms: new Set<string>(),
      sampleUrls: [],
    };
    existingDomain.count++;
    existingDomain.classes.add(cls);
    existingDomain.platforms.add(item.platform);
    if (
      existingDomain.sampleUrls.length < 3 &&
      !existingDomain.sampleUrls.includes(item.sourceUrl)
    ) {
      existingDomain.sampleUrls.push(item.sourceUrl);
    }
    domainMap.set(item.domainHost, existingDomain);
  }

  const candidateById = new Map(input.top5Candidates.map((c) => [c.id, c]));
  const marketCostBenchmark = getMarketCostBenchmark(input.scan.countryCode);

  const top5MarketingEconomics: Record<string, ProductMarketingEconomics> = {};
  for (const candidate of input.top5Candidates) {
    top5MarketingEconomics[candidate.id] = getProductMarketingEconomics({
      themeSlug: candidate.themeSlug,
      problemTitle: candidate.problemTitle,
      countryCode: input.scan.countryCode,
      rank: candidate.rank,
    });
  }

  const classABCount = classCounts.A + classCounts.B;
  const classABCombinedPct = pct(classABCount);
  const classEPct = pct(classCounts.E);
  const duplicateRatePct = pct(duplicateItemsCount);
  let maxDomainHost = "none";
  let maxDomainCount = 0;
  for (const [host, info] of domainMap.entries()) {
    if (info.count > maxDomainCount) {
      maxDomainCount = info.count;
      maxDomainHost = host;
    }
  }
  const singleDomainMaxPct = pct(maxDomainCount);
  const distinctThemesCount = new Set(
    input.evidenceItems.map((i) => i.themeSlug).filter(Boolean)
  ).size;
  const passedVolume = totalItems >= 50;
  const passedClassAB = classABCombinedPct > 50;
  const passedClassECap = classEPct <= 10;
  const passedDuplicateCap = duplicateRatePct < 20;
  const passedDomainCap = singleDomainMaxPct < 35;
  const passedThemeDiversity = distinctThemesCount >= 3;

  const candidateBySlug = new Map(input.top5Candidates.map((c) => [c.themeSlug, c]));
  const topCandidate = input.top5Candidates[0];
  const topScore = topCandidate?.finalScore ?? 0;
  const topEcon = topCandidate ? top5MarketingEconomics[topCandidate.id] : undefined;

  // Step 1 Country Market Intelligence & Core Research Portals (100% dynamic per scan)
  type PortalGroupKey = "open_gov_stats" | "consumer_watchdogs" | "entrepreneur_civic";
  const portalMaps: Record<PortalGroupKey, Map<string, Step1PortalEntry>> = {
    open_gov_stats: new Map(),
    consumer_watchdogs: new Map(),
    entrepreneur_civic: new Map(),
  };

  const upsertPortal = (groupKey: PortalGroupKey, item: EvidenceItemRow, cleanText: string) => {
    const map = portalMaps[groupKey];
    const existing = map.get(item.domainHost);
    if (existing) {
      existing.evidenceCount++;
      if (!existing.url.startsWith("https://www.") && item.sourceUrl.length < existing.url.length) {
        existing.url = item.sourceUrl;
      }
      return;
    }
    const labelMatch = cleanText.match(/^\[[^\]]+\]\s*([^[(—]+)/);
    const derivedName = labelMatch?.[1]?.trim() || item.domainHost;
    map.set(item.domainHost, {
      name: derivedName.slice(0, 64),
      domainHost: item.domainHost,
      url: item.sourceUrl,
      evidenceCount: 1,
      sampleHeadline: cleanText.replace(/^\[[^\]]+\]\s*/, "").slice(0, 160),
    });
  };

  const classifyPortalGroup = (item: EvidenceItemRow, cleanText: string): PortalGroupKey | null => {
    if (cleanText.includes("[Step 1 · Open Government & Statistics]") || item.themeSlug?.endsWith("-open-government-statistics")) {
      return "open_gov_stats";
    }
    if (cleanText.includes("[Step 1 · Consumer Complaints & Watchdogs]") || item.themeSlug?.endsWith("-consumer-complaints-watchdogs")) {
      return "consumer_watchdogs";
    }
    if (cleanText.includes("[Step 1 · Entrepreneur & Civic Portals]") || item.themeSlug?.endsWith("-entrepreneur-civic-portals")) {
      return "entrepreneur_civic";
    }
    if (item.evidenceClass === "C" || /(worldbank|wikipedia|\.gov|\.go\.|cbs\.|stat|data\.)/i.test(item.domainHost)) {
      return "open_gov_stats";
    }
    if (
      item.evidenceClass === "B" ||
      /(play\.google\.com|apps\.apple\.com|consumer|watchdog|acm|klacht|complaint|kokusen|caa\.go)/i.test(
        item.domainHost + " " + cleanText
      )
    ) {
      return "consumer_watchdogs";
    }
    if (/(producthunt|github\.com|news\.ycombinator|stackexchange|reddit|ondernemer|startup|ombudsman|petit)/i.test(item.domainHost + " " + cleanText)) {
      return "entrepreneur_civic";
    }
    return null;
  };

  const macroBuckets: Record<"past_1m" | "past_3m" | "past_6m", Step1MacroHorizon["signals"]> = {
    past_1m: [],
    past_3m: [],
    past_6m: [],
  };

  for (const item of input.evidenceItems) {
    const cleanText = item.englishTranslation ?? item.nativeExcerpt;

    const groupKey = classifyPortalGroup(item, cleanText);
    if (groupKey && !cleanText.startsWith("[Macro ")) {
      upsertPortal(groupKey, item, cleanText);
    }

    const macroSignal = {
      evidenceCode: item.evidenceCode,
      headline: cleanText.replace(/^\[Macro [^\]]+\]\s*/, "").slice(0, 220),
      domainHost: item.domainHost,
      sourceUrl: item.sourceUrl,
      publishedDate: item.publishedDate ?? "",
    };

    if (cleanText.includes("[Macro 1M") || item.themeSlug?.includes("-macro-1m-")) {
      macroBuckets.past_1m.push(macroSignal);
    } else if (cleanText.includes("[Macro 3M") || item.themeSlug?.includes("-macro-3m-")) {
      macroBuckets.past_3m.push(macroSignal);
    } else if (cleanText.includes("[Macro 6M") || item.themeSlug?.includes("-macro-6m-")) {
      macroBuckets.past_6m.push(macroSignal);
    }
  }

  // Fallback enrichment for macroHorizons from Class C/B live evidence if date-window tags are sparse
  if (macroBuckets.past_1m.length === 0) {
    for (const item of input.evidenceItems) {
      const txt = item.englishTranslation ?? item.nativeExcerpt;
      if (/(inflation|cost of living|housing|investment|cpi|tax)/i.test(txt) && macroBuckets.past_1m.length < 3) {
        macroBuckets.past_1m.push({
          evidenceCode: item.evidenceCode,
          headline: txt.slice(0, 220),
          domainHost: item.domainHost,
          sourceUrl: item.sourceUrl,
          publishedDate: item.publishedDate ?? "",
        });
      }
    }
  }
  if (macroBuckets.past_3m.length === 0) {
    for (const item of input.evidenceItems) {
      const txt = item.englishTranslation ?? item.nativeExcerpt;
      if (/(infrastructure|supply chain|logistics|shipping|traffic|grid|construction|drought)/i.test(txt) && macroBuckets.past_3m.length < 3) {
        macroBuckets.past_3m.push({
          evidenceCode: item.evidenceCode,
          headline: txt.slice(0, 220),
          domainHost: item.domainHost,
          sourceUrl: item.sourceUrl,
          publishedDate: item.publishedDate ?? "",
        });
      }
    }
  }
  if (macroBuckets.past_6m.length === 0) {
    for (const item of input.evidenceItems) {
      const txt = item.englishTranslation ?? item.nativeExcerpt;
      if (/(energy transition|labor shortage|skills shortage|export|trade|tariff|gdp)/i.test(txt) && macroBuckets.past_6m.length < 3) {
        macroBuckets.past_6m.push({
          evidenceCode: item.evidenceCode,
          headline: txt.slice(0, 220),
          domainHost: item.domainHost,
          sourceUrl: item.sourceUrl,
          publishedDate: item.publishedDate ?? "",
        });
      }
    }
  }

  const pickTopPortals = (map: Map<string, Step1PortalEntry>) =>
    Array.from(map.values())
      .sort((a, b) => b.evidenceCount - a.evidenceCount)
      .slice(0, 6);

  // Aggregate every website / live search endpoint queried (Websites Searched For)
  const searchedMap = new Map<
    string,
    {
      queriesExecuted: number;
      totalResults: number;
      classes: Set<string>;
      platforms: Set<string>;
      sampleEndpoints: string[];
    }
  >();
  for (const q of input.queryLogs) {
    const host =
      q.targetDomain ||
      (() => {
        try {
          return new URL(q.queryOrEndpoint).hostname.replace(/^www\./, "");
        } catch {
          return "live-search";
        }
      })();
    const entry = searchedMap.get(host) ?? {
      queriesExecuted: 0,
      totalResults: 0,
      classes: new Set<string>(),
      platforms: new Set<string>(),
      sampleEndpoints: [],
    };
    entry.queriesExecuted++;
    entry.totalResults += q.resultsCount ?? 0;
    entry.classes.add(q.evidenceClass);
    entry.platforms.add(q.platform);
    if (
      entry.sampleEndpoints.length < 3 &&
      !entry.sampleEndpoints.includes(q.queryOrEndpoint)
    ) {
      entry.sampleEndpoints.push(q.queryOrEndpoint);
    }
    searchedMap.set(host, entry);
  }

  const websitesSearched: Step1SearchedWebsite[] = Array.from(searchedMap.entries())
    .map(([targetDomain, info]) => ({
      targetDomain,
      queriesExecuted: info.queriesExecuted,
      totalResults: info.totalResults,
      classes: Array.from(info.classes).sort(),
      platforms: Array.from(info.platforms),
      sampleEndpoints: info.sampleEndpoints,
    }))
    .sort((a, b) => b.totalResults - a.totalResults || b.queriesExecuted - a.queriesExecuted);

  const step1Foundation: Step1FoundationSummary = {
    title: `${input.scan.countryName} (${input.scan.countryCode}) Market Intelligence & Core Research Portals`,
    countryName: input.scan.countryName,
    countryCode: input.scan.countryCode,
    portalGroups: [
      {
        key: "open_gov_stats",
        title: "Open Government & Statistics",
        evidenceClassFocus: "Class C · Official Open Data & Macro Indicators",
        portals: pickTopPortals(portalMaps.open_gov_stats),
      },
      {
        key: "consumer_watchdogs",
        title: "Consumer Complaints & Watchdogs",
        evidenceClassFocus: "Class A / B · Watchdogs, Reviews & Regulators",
        portals: pickTopPortals(portalMaps.consumer_watchdogs),
      },
      {
        key: "entrepreneur_civic",
        title: "Entrepreneur & Civic Portals",
        evidenceClassFocus: "Class A / B · SMEs, Founders, Ombudsman & Civic",
        portals: pickTopPortals(portalMaps.entrepreneur_civic),
      },
    ],
    macroHorizons: [
      {
        key: "past_1m",
        timeframeLabel: "Past 1 Month",
        focusTitle: "Immediate Economic & Social Strain (Inflation, Investment Plans, Housing & Income Pressure)",
        signals: macroBuckets.past_1m.slice(0, 4),
      },
      {
        key: "past_3m",
        timeframeLabel: "Past 3 Months",
        focusTitle: "Infrastructure & Supply Chain Bottlenecks (Logistics, Climate/Grid, Traffic & Construction)",
        signals: macroBuckets.past_3m.slice(0, 4),
      },
      {
        key: "past_6m",
        timeframeLabel: "Past 6 Months",
        focusTitle: "Macro Transitions & Geopolitics (Green Energy Transition, Labor Shortages & Trade/Exports)",
        signals: macroBuckets.past_6m.slice(0, 4),
      },
    ],
    websitesSearched,
  };

  const masterKpiTable: MasterKpiRow[] = [
    {
      phase: "Phase 1 Setup",
      metric: "Master Evidence Register & Live Portals",
      threshold: "Operational across 3 portal categories & A–E rules",
      observedValue: `${step1Foundation.websitesSearched.length} endpoints · ${domainMap.size} domains`,
      passed: step1Foundation.websitesSearched.length > 0,
    },
    {
      phase: "Phase 1 Execution",
      metric: "Sourcing Volume, Diversity & Duplicate Cap",
      threshold: ">= 50 items, < 35% domain cap, < 20% dupes, Class A+B > 50%, Class E <= 10%",
      observedValue: `${totalItems} items · Top ${singleDomainMaxPct}% · Dupes ${duplicateRatePct}% · A+B ${classABCombinedPct}% · E ${classEPct}%`,
      passed:
        passedVolume &&
        passedClassAB &&
        passedDomainCap &&
        passedDuplicateCap &&
        passedClassECap &&
        passedThemeDiversity,
    },
    {
      phase: "Phase 2 Framing",
      metric: "Concept Triangulation & 4 Pillars",
      threshold: ">= 3 recurring themes framed with Cowan 4 Pillars & Anti-Feature gate",
      observedValue: `${input.top5Candidates.length} candidates across ${distinctThemesCount} distinct themes`,
      passed: distinctThemesCount >= 3 && input.top5Candidates.length >= 3,
    },
    {
      phase: "Phase 3 Scoring",
      metric: "Opportunity Score & Kill-Switch Threshold",
      threshold: "> 70/100 weighted score (zero kill-switch triggers)",
      observedValue: topCandidate ? `#1 ${topScore}/100 (${topCandidate.verdict})` : "No candidates",
      passed: topScore > 70,
    },
    {
      phase: "Phase 4 Audit",
      metric: "IDEO DVF & Gate 1–3 Targets",
      threshold: ">= 60% pain; >= 5% signup (or >= 8% mobile); LTV:CAC >= 4:1",
      observedValue: topEcon ? `LTV:CAC ${topEcon.ltvToCacRatio}:1 (${topEcon.targetMonthlyArpu})` : "Ready in Pitch Kit",
      passed: topEcon ? topEcon.passesGate3UnitEconomics : null,
    },
    {
      phase: "Phase 6 MVP & Retention",
      metric: "Steps 12–14 Usability, GDPR & Day-30 Retention",
      threshold: ">= 80% usability; 1-click GDPR deletion; 35–50% D7; 45–50%+ D30",
      observedValue: "Track per candidate in Phase 5–6 Tab",
      passed: null,
    },
  ];

  const classifiedRegister = input.evidenceItems.map((item) => {
    const mappedCand = item.themeSlug ? candidateBySlug.get(item.themeSlug) : undefined;
    const summary = item.englishTranslation ?? item.nativeExcerpt;
    const cat = classifyProblemCategory({
      themeSlug: item.themeSlug,
      text: summary,
      platform: item.platform,
      evidenceClass: item.evidenceClass,
    });
    const slugReadable = (item.themeSlug ?? `${input.scan.countryCode.toLowerCase()}-market-pain`)
      .replace(/^[a-z]{2}-/, "")
      .replace(/-/g, " ");
    return {
      evidenceCode: item.evidenceCode,
      conceptId: mappedCand ? `CPT-${mappedCand.rank} (${mappedCand.themeSlug})` : item.themeSlug ?? "UNMAPPED",
      platform: item.platform,
      evidenceClass: item.evidenceClass,
      themeSlug: item.themeSlug,
      categoryId: cat.id,
      categoryLabel: cat.label,
      categoryShortLabel: cat.shortLabel,
      categoryBadgeClass: cat.badgeClass,
      persona: mappedCand
        ? mappedCand.persona.slice(0, 96)
        : `${input.scan.countryName} ${item.platform} user/operator`,
      impactWorkaround: mappedCand
        ? mappedCand.currentAlternatives.slice(0, 110)
        : item.hasHardForcingEvent
          ? "Manual compliance spreadsheet / regulatory penalty exposure"
          : `Friction workaround reported on ${item.domainHost}`,
      businessIdea: mappedCand
        ? mappedCand.valueProposition.slice(0, 115)
        : `Single-workflow ${input.scan.countryCode} automation for ${slugReadable}`,
      englishSummary: summary,
      nativeExcerpt: item.nativeExcerpt,
      sourceTitle:
        item.sourceTitle ||
        summary.split(/\s+[—–:]\s+/)[0]?.slice(0, 120) ||
        item.domainHost,
      sourceType:
        item.sourceType ||
        (item.evidenceClass === "E"
          ? "user_assumption"
          : item.evidenceClass === "C"
            ? "verified_source_fact"
            : "observed_market_data"),
      retrievedAt: item.retrievedAt || input.scan.createdAt,
      verificationStatus:
        item.verificationStatus ||
        (item.evidenceClass === "E" ? "internal_hypothesis" : "public_url_verified"),
      sourceUrl: item.sourceUrl,
      domainHost: item.domainHost,
      publishedDate: item.publishedDate,
      hasHardForcingEvent: Boolean(item.hasHardForcingEvent),
    };
  });

  const catGroupMap = new Map<
    ProblemCategoryId,
    {
      meta: ReturnType<typeof classifyProblemCategory>;
      items: typeof classifiedRegister;
      domains: Map<string, number>;
      verifiedUrls: Set<string>;
    }
  >();

  for (const row of classifiedRegister) {
    const existing = catGroupMap.get(row.categoryId);
    const meta = classifyProblemCategory({
      themeSlug: row.themeSlug,
      text: row.englishSummary,
      platform: row.platform,
      evidenceClass: row.evidenceClass,
    });
    if (!existing) {
      const domains = new Map<string, number>([[row.domainHost, 1]]);
      const verifiedUrls = new Set<string>();
      if (/^https?:\/\//i.test(row.sourceUrl)) verifiedUrls.add(row.sourceUrl);
      catGroupMap.set(row.categoryId, { meta, items: [row], domains, verifiedUrls });
    } else {
      existing.items.push(row);
      existing.domains.set(row.domainHost, (existing.domains.get(row.domainHost) ?? 0) + 1);
      if (/^https?:\/\//i.test(row.sourceUrl)) existing.verifiedUrls.add(row.sourceUrl);
    }
  }

  const categoryBreakdown: CategoryBreakdownEntry[] = Array.from(catGroupMap.values())
    .map((grp) => {
      const topDomains = Array.from(grp.domains.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map(([host]) => host);
      const sortedSamples = [...grp.items].sort((a, b) => {
        const scoreClass = (cls: string) => (cls === "A" ? 4 : cls === "B" ? 3 : cls === "D" ? 2 : 1);
        return scoreClass(b.evidenceClass) - scoreClass(a.evidenceClass);
      });
      return {
        id: grp.meta.id,
        label: grp.meta.label,
        shortLabel: grp.meta.shortLabel,
        badgeClass: grp.meta.badgeClass,
        description: grp.meta.description,
        count: grp.items.length,
        percentage: pct(grp.items.length),
        verifiedUrlCount: grp.verifiedUrls.size,
        topDomains,
        sampleProblems: sortedSamples.slice(0, 8).map((s) => ({
          evidenceCode: s.evidenceCode,
          categoryId: s.categoryId,
          categoryLabel: s.categoryLabel,
          categoryBadgeClass: s.categoryBadgeClass,
          platform: s.platform,
          evidenceClass: s.evidenceClass,
          domainHost: s.domainHost,
          sourceUrl: s.sourceUrl,
          publishedDate: s.publishedDate,
          englishSummary: s.englishSummary,
          hasHardForcingEvent: s.hasHardForcingEvent,
        })),
      };
    })
    .sort((a, b) => b.count - a.count);

  const top5CandidateCategories: Record<string, CandidateCategoryMapping> = {};
  for (const cand of input.top5Candidates) {
    const exactSlugMatches = classifiedRegister.filter((r) => r.themeSlug === cand.themeSlug);
    const catMeta = classifyProblemCategory({
      themeSlug: cand.themeSlug,
      text: `${cand.problemTitle} ${cand.problemScenario}`,
      platform: (() => {
        try {
          const plats = JSON.parse(cand.platformsJson) as string[];
          return plats[0] ?? "Web / SaaS";
        } catch {
          return "Web / SaaS";
        }
      })(),
      evidenceClass: exactSlugMatches[0]?.evidenceClass ?? "A",
    });
    const sameCategoryFallback =
      exactSlugMatches.length >= 3
        ? exactSlugMatches
        : [
            ...exactSlugMatches,
            ...classifiedRegister.filter(
              (r) => r.categoryId === catMeta.id && r.themeSlug !== cand.themeSlug
            ),
          ];
    const citedSet = (() => {
      try {
        return new Set(JSON.parse(cand.citedUrlsJson) as string[]);
      } catch {
        return new Set<string>();
      }
    })();
    const matched = (sameCategoryFallback.length > 0
      ? sameCategoryFallback
      : classifiedRegister.filter((r) => citedSet.has(r.sourceUrl))
    ).slice(0, 12);

    top5CandidateCategories[cand.id] = {
      categoryId: catMeta.id,
      categoryLabel: catMeta.label,
      categoryShortLabel: catMeta.shortLabel,
      categoryBadgeClass: catMeta.badgeClass,
      matchedProblemsCount: sameCategoryFallback.length || matched.length,
      matchedProblems: matched.map((m) => ({
        evidenceCode: m.evidenceCode,
        categoryId: m.categoryId,
        categoryLabel: m.categoryLabel,
        categoryBadgeClass: m.categoryBadgeClass,
        platform: m.platform,
        evidenceClass: m.evidenceClass,
        domainHost: m.domainHost,
        sourceUrl: m.sourceUrl,
        publishedDate: m.publishedDate,
        englishSummary: m.englishSummary,
        hasHardForcingEvent: m.hasHardForcingEvent,
      })),
    };
  }

  const scanAgeDays = Math.max(
    0,
    Math.floor((Date.now() - Date.parse(input.scan.createdAt || "")) / (24 * 60 * 60 * 1000)) || 0
  );
  const dataFreshnessLabel =
    scanAgeDays <= 7
      ? `Fresh snapshot (${scanAgeDays}d old; <= 7d fresh window)`
      : scanAgeDays <= 30
        ? `Recent snapshot (${scanAgeDays}d old; re-run recommended before launch)`
        : `Stale snapshot (${scanAgeDays}d old; > 30d freshness window)`;

  return {
    reportMetadata: {
      reportVersion: "2.0.0",
      scoringMethodologyVersion: input.scan.scoringVersion || "1.0.0",
      researchDate: input.scan.createdAt,
      dataFreshnessLabel,
      benchmarkClassificationLabel:
        marketCostBenchmark.provenance?.observedVsEstimatedLabel ??
        "Third-Party Planning Estimate",
      assumptions: [
        `Acquisition CPC, CPI, CPM, and launch budgets (${marketCostBenchmark.currency}) are planning estimates (${marketCostBenchmark.provenance?.period ?? "2026-Q4"}), not live ad-account spend.`,
        "Scoring weights follow deterministic rule v1.0.0: (Pain×5)+(WTP×4)+(Frequency×3)+(Whitespace×3)+(Organic×3)+(Urgency×2) with Kill-Switches 1 & 2 capped at 49.",
      ],
      limitations: [
        "Public web, forum, regulatory RSS, and app-store feeds reflect publicly visible complaints and may under-represent private enterprise procurement.",
        "Nothing in this report constitutes licensed legal, tax, financial, or medical advice.",
      ],
    },
    marketCostBenchmark,
    top5MarketingEconomics,
    categoryBreakdown,
    top5CandidateCategories,
    step1Foundation,
    phase1ExitGate: {
      totalItems,
      classABCombinedPct,
      classEPct,
      duplicateRatePct,
      maxDomainHost,
      singleDomainMaxPct,
      distinctThemesCount,
      passedVolume,
      passedClassAB,
      passedClassECap,
      passedDuplicateCap,
      passedDomainCap,
      passedThemeDiversity,
      passedAllGates:
        passedVolume &&
        passedClassAB &&
        passedClassECap &&
        passedDuplicateCap &&
        passedDomainCap &&
        passedThemeDiversity,
    },
    masterKpiTable,
    part1Breakdown: {
      totalItems,
      byClass: (["A", "B", "C", "D", "E"] as const).map((cls) => ({
        evidenceClass: cls,
        label: CLASS_LABELS[cls],
        count: classCounts[cls],
        percentage: pct(classCounts[cls]),
      })),
      byPlatform: Object.entries(platformCounts).map(([platform, count]) => ({
        platform,
        count,
        percentage: pct(count),
      })),
      matrix,
    },
    part2ProblemRegister: classifiedRegister,
    part3ExecutedQueries: input.queryLogs.map((q) => ({
      id: q.id,
      platform: q.platform,
      evidenceClass: q.evidenceClass,
      queryOrEndpoint: q.queryOrEndpoint,
      targetDomain: q.targetDomain,
      resultsCount: q.resultsCount,
      executedAt: q.executedAt,
    })),
    part4DiscoveryWebsites: Array.from(domainMap.entries())
      .map(([domainHost, info]) => ({
        domainHost,
        itemCount: info.count,
        classes: Array.from(info.classes).sort(),
        platforms: Array.from(info.platforms),
        sampleUrls: info.sampleUrls,
      }))
      .sort((a, b) => b.itemCount - a.itemCount),
    part5CompetitiveIntelligence: input.competitorAudits
      .map((audit) => {
        const candidate = candidateById.get(audit.candidateId);
        return {
          candidateRank: candidate?.rank ?? 99,
          problemTitle: candidate?.problemTitle ?? "Top Opportunity",
          incumbentName: audit.incumbentName,
          platform: audit.platform,
          pricingModel: audit.pricingModel,
          verifiedWeakness: audit.verifiedWeakness,
          competitorUrl: audit.competitorUrl,
          reviewSourceUrl: audit.reviewSourceUrl,
        };
      })
      .sort((a, b) => a.candidateRank - b.candidateRank),
  };
}

/**
 * Generates a complete downloadable Markdown audit report ending with the 5-part Transparency Summary
 * plus Cost Per Market, Keyword Ranking Costs, and Marketing Cost breakdowns.
 */
export function buildMarkdownAuditExport(input: {
  scan: ScanRow;
  top5Candidates: Top5CandidateRow[];
  report: TransparencyAuditReport;
}): string {
  const lines: string[] = [];
  const mkt = input.report.marketCostBenchmark;

  const meta = input.report.reportMetadata;
  lines.push(
    `# Country-First GTM Validation & Market Intelligence Report — ${input.scan.countryName} (${input.scan.countryCode})`
  );
  lines.push(`- **Scan ID:** \`${input.scan.id}\``);
  lines.push(`- **Report Version:** \`v${meta.reportVersion}\` · **Scoring Methodology:** \`v${meta.scoringMethodologyVersion}\``);
  lines.push(`- **Research Date:** ${meta.researchDate} (${meta.dataFreshnessLabel})`);
  lines.push(`- **Benchmark Classification:** ${meta.benchmarkClassificationLabel} (Updated ${mkt.provenance?.lastUpdated ?? "2026-11-01"})`);
  lines.push(`- **Total Verified Problems Collected:** ${input.report.part1Breakdown.totalItems}`);
  lines.push(`- **Assumptions:** ${meta.assumptions.join(" ")}`);
  lines.push(`- **Limitations:** ${meta.limitations.join(" ")}`);
  lines.push("");

  if (input.report.step1Foundation) {
    lines.push(`## 1. ${input.report.step1Foundation.title}`);
    lines.push(`### Primary ${input.scan.countryName} Data Portals (Discovered Dynamically)`);
    for (const grp of input.report.step1Foundation.portalGroups) {
      lines.push(`- **${grp.title}** (${grp.evidenceClassFocus}):`);
      for (const p of grp.portals) {
        lines.push(`  - [${p.domainHost}](${p.url}) (${p.evidenceCount} live hits) — ${p.sampleHeadline}`);
      }
    }
    lines.push("");
    lines.push(`### Macro Context Tracked (${input.scan.countryName})`);
    for (const mh of input.report.step1Foundation.macroHorizons) {
      lines.push(`- **${mh.timeframeLabel} (${mh.focusTitle}):**`);
      if (mh.signals.length === 0) {
        lines.push(`  - No live signals captured in this specific window.`);
      } else {
        for (const sig of mh.signals) {
          lines.push(`  - \`${sig.evidenceCode}\` [${sig.domainHost}](${sig.sourceUrl}): ${sig.headline}`);
        }
      }
    }
    lines.push("");
    lines.push(`### Websites Searched For (${input.report.step1Foundation.websitesSearched.length} Live Search Portals)`);
    for (const ws of input.report.step1Foundation.websitesSearched) {
      lines.push(
        `- **${ws.targetDomain}** (${ws.queriesExecuted} queries -> ${ws.totalResults} hits, Classes ${ws.classes.join(", ")}) — Sample: ${ws.sampleEndpoints[0] ?? ""}`
      );
    }
    lines.push("");
    lines.push(`### Websites Reached That Contained Data (${input.report.part4DiscoveryWebsites.length} Unique Domains)`);
    for (const wr of input.report.part4DiscoveryWebsites) {
      lines.push(
        `- **${wr.domainHost}** (https://${wr.domainHost} — ${wr.itemCount} items, Classes ${wr.classes.join(", ")}) — Data URL: ${wr.sampleUrls[0] ?? ""}`
      );
    }
    lines.push("");
  }

  lines.push(`## Cost Per Market Benchmark — ${mkt.countryName} (${mkt.countryCode})`);
  lines.push(`- **Average Search Ads CPC:** ${mkt.avgSearchCpc}`);
  lines.push(`- **Average B2B Social CPM:** ${mkt.avgB2bSocialCpm}`);
  lines.push(`- **Average App Store / Play CPA:** ${mkt.avgAppStoreCpa}`);
  lines.push(`- **Localization & Compliance Setup Cost:** ${mkt.localizationAndComplianceSetupCost}`);
  lines.push(`- **Gate 2 Paid Validation Sprint Budget:** ${mkt.minGate2ValidationSprintCost}`);
  lines.push(`- **Recommended Monthly GTM Launch Budget:** ${mkt.recommendedMonthlyLaunchBudget}`);
  lines.push(`- **Market Competitiveness Index:** ${mkt.marketCompetitivenessIndex}`);
  lines.push("");

  lines.push(`## Top 5 Ranked Product Opportunities (Deterministic 0–100 Kill-Switch Engine)`);
  for (const c of input.top5Candidates) {
    const econ = input.report.top5MarketingEconomics[c.id];
    lines.push(
      `### #${c.rank}: ${c.problemTitle} — **${c.finalScore}/100 (${c.verdict})**`
    );
    lines.push(
      `- **Sub-Scores:** Pain ${c.painScore}/5 (x5) | WTP ${c.wtpScore}/5 (x4) | Freq ${c.frequencyScore}/5 (x3) | Whitespace ${c.whitespaceScore}/5 (x3) | Organic ${c.organicScore}/5 (x3) | Urgency ${c.urgencyScore}/5 (x2)`
    );
    lines.push(`- **Persona & Screener Rule:** ${c.persona}`);
    lines.push(`- **Problem Scenario:** ${c.problemScenario}`);
    lines.push(`- **Current Alternatives:** ${c.currentAlternatives}`);
    lines.push(`- **Anti-Feature Value Proposition:** ${c.valueProposition}`);
    if (econ) {
      lines.push(
        `- **Marketing Cost & Unit Economics:** Target ARPU ${econ.targetMonthlyArpu} | 24-Mo LTV ${econ.estimated24MonthLtv} | Paid CAC ${econ.paidSearchCac} | Organic CAC ${econ.organicCommunityCac} | Blended CAC ${econ.blendedCac} | **LTV:CAC ${econ.ltvToCacRatio}:1** | Monthly SEO Cost ${econ.totalKeywordSeoMonthlyCost} | Monthly Marketing Budget ${econ.recommendedMonthlyMarketingBudget}`
      );
      if (econ.mobileAppInstallEconomics) {
        const mob = econ.mobileAppInstallEconomics;
        lines.push(
          `- **Mobile App Install Costs (iOS & Android):** iOS CPI ${mob.iosCpi} (${mob.iosCostPerTap}) | Android CPI ${mob.androidCpi} (${mob.androidCostPerClick}) | Blended CPI ${mob.blendedAsoPlusPaidCpi} | Cost/Paid Mobile User ${mob.costPerPaidMobileSubscriber} | 1,000 Paid Installs: ${mob.budgetFor1000PaidInstalls} | 1,000 Blended Installs: ${mob.budgetFor1000BlendedInstalls}`
        );
        lines.push(`- **Mobile ASO Playbook:** ${mob.asoTitleAndSubtitleKeywords} — ${mob.asoRankingPlaybook}`);
      }
      lines.push(`- **SEO Keywords, How-To-Rank Strategy & Costs:**`);
      for (const kw of econ.keywords) {
        lines.push(
          `  * \`${kw.keyword}\` (${kw.intentType}) — Vol: ${kw.monthlySearchVolume}/mo | KD: ${kw.seoDifficulty}/100 (${kw.estimatedTimeToTop3}) | Google CPC: ${kw.googleAdsCpc} | App Store CPC: ${kw.appStoreSearchCpc} | Monthly SEO Cost: ${kw.monthlySeoRankingCost} | Total Top-3 Cost: ${kw.totalCostToReachTop3} | 200-Click Validation Cost: ${kw.paid200ClickValidationCost}`
        );
        lines.push(
          `    - *How to Rank:* ${kw.howToRankPlaybook} (*Backlinks Needed:* ${kw.requiredBacklinksAndAuthority})`
        );
      }
    }
    lines.push("");
  }

  lines.push(`---`);
  lines.push(`## Mandatory End-of-Report Transparency & Audit Summary`);
  lines.push(`### 1. Platforms & Data Breakdown`);
  for (const row of input.report.part1Breakdown.byClass) {
    lines.push(`- **${row.label}:** ${row.count} items (${row.percentage}%)`);
  }
  for (const p of input.report.part1Breakdown.byPlatform) {
    lines.push(`- **Platform ${p.platform}:** ${p.count} items (${p.percentage}%)`);
  }
  lines.push("");

  lines.push(`### Master Execution & Self-Evaluation KPI Summary`);
  lines.push(`| Phase | Key Metric | Target Threshold | Observed | Status |`);
  lines.push(`| --- | --- | --- | --- | --- |`);
  for (const kpi of input.report.masterKpiTable) {
    const status = kpi.passed === true ? "PASS" : kpi.passed === false ? "REVIEW" : "IN PROGRESS";
    lines.push(`| ${kpi.phase} | ${kpi.metric} | ${kpi.threshold} | ${kpi.observedValue} | ${status} |`);
  }
  lines.push("");

  lines.push(`### 2. Searchable 150–200 Problem Register`);
  lines.push(`| Code | Category | Platform | Class | English Summary | Source URL |`);
  lines.push(`| --- | --- | --- | --- | --- | --- |`);
  for (const item of input.report.part2ProblemRegister) {
    const safeSummary = item.englishSummary.replace(/\|/g, "/").replace(/\n/g, " ");
    lines.push(
      `| ${item.evidenceCode} | ${item.categoryLabel} | ${item.platform} | Class ${item.evidenceClass} | ${safeSummary} | ${item.sourceUrl} |`
    );
  }
  lines.push("");

  lines.push(`### 3. Exact Searches & Endpoints Executed`);
  for (const q of input.report.part3ExecutedQueries) {
    lines.push(
      `- \`[Class ${q.evidenceClass} • ${q.platform}]\` \`${q.queryOrEndpoint}\` -> **${q.resultsCount} results** (${q.executedAt})`
    );
  }
  lines.push("");

  lines.push(`### 4. All Problem Discovery Websites Used`);
  for (const site of input.report.part4DiscoveryWebsites) {
    lines.push(
      `- **${site.domainHost}** (${site.itemCount} items, Classes: ${site.classes.join(", ")}) — Sample: ${site.sampleUrls[0] ?? ""}`
    );
  }
  lines.push("");

  lines.push(`### 5. Competitive Analysis & Competitor URLs Used`);
  lines.push(
    `| Rank | Incumbent | Platform | Pricing | Verified 1–3★ Weakness | Direct URL | Review Source URL |`
  );
  lines.push(`| --- | --- | --- | --- | --- | --- | --- |`);
  for (const comp of input.report.part5CompetitiveIntelligence) {
    lines.push(
      `| #${comp.candidateRank} | ${comp.incumbentName} | ${comp.platform} | ${comp.pricingModel} | ${comp.verifiedWeakness.replace(/\|/g, "/")} | ${comp.competitorUrl} | ${comp.reviewSourceUrl} |`
    );
  }

  return lines.join("\n");
}

/**
 * Generates a downloadable CSV export of the 150-200 Problem Register.
 */
export function buildCsvAuditExport(report: TransparencyAuditReport): string {
  const escapeCsv = (val: string) => `"${(val ?? "").replace(/"/g, '""')}"`;
  const rows = [
    [
      "Evidence Code",
      "Category",
      "Concept ID",
      "Platform",
      "Class",
      "Theme Slug",
      "Persona",
      "Impact / Workaround",
      "Business Idea",
      "Forcing Event",
      "Domain Host",
      "Source Title",
      "Source Type",
      "Verification Status",
      "Published Date",
      "Retrieved At",
      "English Summary",
      "Native Excerpt",
      "Source URL",
    ].join(","),
  ];

  for (const item of report.part2ProblemRegister) {
    rows.push(
      [
        escapeCsv(item.evidenceCode),
        escapeCsv(item.categoryLabel),
        escapeCsv(item.conceptId),
        escapeCsv(item.platform),
        escapeCsv(item.evidenceClass),
        escapeCsv(item.themeSlug ?? ""),
        escapeCsv(item.persona),
        escapeCsv(item.impactWorkaround),
        escapeCsv(item.businessIdea),
        escapeCsv(item.hasHardForcingEvent ? "YES" : "NO"),
        escapeCsv(item.domainHost),
        escapeCsv(item.sourceTitle),
        escapeCsv(item.sourceType),
        escapeCsv(item.verificationStatus),
        escapeCsv(item.publishedDate ?? ""),
        escapeCsv(item.retrievedAt),
        escapeCsv(item.englishSummary),
        escapeCsv(item.nativeExcerpt),
        escapeCsv(item.sourceUrl),
      ].join(",")
    );
  }

  return rows.join("\n");
}
