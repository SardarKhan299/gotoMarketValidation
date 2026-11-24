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

export interface TransparencyAuditReport {
  marketCostBenchmark: MarketCostBenchmark;
  top5MarketingEconomics: Record<string, ProductMarketingEconomics>;
  step1Foundation: Step1FoundationSummary;
  phase1ExitGate: {
    totalItems: number;
    classABCombinedPct: number;
    maxDomainHost: string;
    singleDomainMaxPct: number;
    distinctThemesCount: number;
    passedVolume: boolean;
    passedClassAB: boolean;
    passedDomainCap: boolean;
    passedThemeDiversity: boolean;
    passedAllGates: boolean;
  };
  part1Breakdown: {
    totalItems: number;
    byClass: Array<{
      evidenceClass: "A" | "B" | "C" | "D";
      label: string;
      count: number;
      percentage: number;
    }>;
    byPlatform: Array<{
      platform: string;
      count: number;
      percentage: number;
    }>;
    matrix: Record<string, Record<"A" | "B" | "C" | "D", number>>;
  };
  part2ProblemRegister: Array<{
    evidenceCode: string;
    platform: string;
    evidenceClass: string;
    themeSlug: string | null;
    englishSummary: string;
    nativeExcerpt: string;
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

const CLASS_LABELS: Record<"A" | "B" | "C" | "D", string> = {
  A: "Class A — Direct User, SME & App Store Pain",
  B: "Class B — Regulatory, Tax & Watchdog Enforcement",
  C: "Class C — Official Open Government & Macro Statistics",
  D: "Class D — Competitive Intelligence & Pricing Metadata",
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

  const classCounts: Record<"A" | "B" | "C" | "D", number> = { A: 0, B: 0, C: 0, D: 0 };
  const platformCounts: Record<string, number> = {
    "Web / SaaS": 0,
    Android: 0,
    iOS: 0,
  };
  const matrix: Record<string, Record<"A" | "B" | "C" | "D", number>> = {
    "Web / SaaS": { A: 0, B: 0, C: 0, D: 0 },
    Android: { A: 0, B: 0, C: 0, D: 0 },
    iOS: { A: 0, B: 0, C: 0, D: 0 },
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

  for (const item of input.evidenceItems) {
    const cls = (item.evidenceClass as "A" | "B" | "C" | "D") || "A";
    classCounts[cls] = (classCounts[cls] ?? 0) + 1;
    platformCounts[item.platform] = (platformCounts[item.platform] ?? 0) + 1;
    if (!matrix[item.platform]) {
      matrix[item.platform] = { A: 0, B: 0, C: 0, D: 0 };
    }
    matrix[item.platform][cls] = (matrix[item.platform][cls] ?? 0) + 1;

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
  const passedDomainCap = singleDomainMaxPct < 35;
  const passedThemeDiversity = distinctThemesCount >= 3;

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

  return {
    marketCostBenchmark,
    top5MarketingEconomics,
    step1Foundation,
    phase1ExitGate: {
      totalItems,
      classABCombinedPct,
      maxDomainHost,
      singleDomainMaxPct,
      distinctThemesCount,
      passedVolume,
      passedClassAB,
      passedDomainCap,
      passedThemeDiversity,
      passedAllGates:
        passedVolume && passedClassAB && passedDomainCap && passedThemeDiversity,
    },
    part1Breakdown: {
      totalItems,
      byClass: (["A", "B", "C", "D"] as const).map((cls) => ({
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
    part2ProblemRegister: input.evidenceItems.map((item) => ({
      evidenceCode: item.evidenceCode,
      platform: item.platform,
      evidenceClass: item.evidenceClass,
      themeSlug: item.themeSlug,
      englishSummary: item.englishTranslation ?? item.nativeExcerpt,
      nativeExcerpt: item.nativeExcerpt,
      sourceUrl: item.sourceUrl,
      domainHost: item.domainHost,
      publishedDate: item.publishedDate,
      hasHardForcingEvent: Boolean(item.hasHardForcingEvent),
    })),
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

  lines.push(
    `# Country-First GTM Validation & Market Intelligence Report — ${input.scan.countryName} (${input.scan.countryCode})`
  );
  lines.push(`- **Scan ID:** \`${input.scan.id}\``);
  lines.push(`- **Generated At:** ${input.scan.createdAt}`);
  lines.push(`- **Total Verified Problems Collected:** ${input.report.part1Breakdown.totalItems}`);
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

  lines.push(`### 2. Searchable 150–200 Problem Register`);
  lines.push(`| Code | Platform | Class | English Summary | Source URL |`);
  lines.push(`| --- | --- | --- | --- | --- |`);
  for (const item of input.report.part2ProblemRegister) {
    const safeSummary = item.englishSummary.replace(/\|/g, "/").replace(/\n/g, " ");
    lines.push(
      `| ${item.evidenceCode} | ${item.platform} | Class ${item.evidenceClass} | ${safeSummary} | ${item.sourceUrl} |`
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
      "Platform",
      "Class",
      "Theme Slug",
      "Forcing Event",
      "Domain Host",
      "Published Date",
      "English Summary",
      "Native Excerpt",
      "Source URL",
    ].join(","),
  ];

  for (const item of report.part2ProblemRegister) {
    rows.push(
      [
        escapeCsv(item.evidenceCode),
        escapeCsv(item.platform),
        escapeCsv(item.evidenceClass),
        escapeCsv(item.themeSlug ?? ""),
        escapeCsv(item.hasHardForcingEvent ? "YES" : "NO"),
        escapeCsv(item.domainHost),
        escapeCsv(item.publishedDate ?? ""),
        escapeCsv(item.englishSummary),
        escapeCsv(item.nativeExcerpt),
        escapeCsv(item.sourceUrl),
      ].join(",")
    );
  }

  return rows.join("\n");
}
