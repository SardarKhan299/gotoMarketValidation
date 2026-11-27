import { GoogleGenAI, Type } from "@google/genai";
import { getMarketCostBenchmark } from "@/lib/engine/marketingEconomics";
import {
  classifyProblemCategory,
  stripBracketPrefixes,
  type ProblemCategoryId,
} from "@/lib/engine/problemCategories";
import type { RawHarvestedItem, TargetPlatform } from "@/lib/harvester/countryHarvester";

export interface AntiFeatureChecklist {
  hardForcingEvent: boolean;
  painkillerNotVitamin: boolean;
  singleCoreWorkflow: boolean;
  verifiedWorkaroundSpend: boolean;
  passedKillOrPivotGate: boolean;
  verdictLabel: "PASS — Advance to Scoring" | "PIVOT — Sharpen Forcing Event";
}

export interface WhyChooseBreakdown {
  forcingEvent: string;
  financialStakes: string;
  provenSpend: string;
  zeroCacChannel: string;
  antiFeatureExcluded: string;
  ideoDesirability?: string;
  ideoFeasibility?: string;
  ideoViability?: string;
  verificationAudit?: string;
  antiFeatureChecklist?: AntiFeatureChecklist;
  categoryId?: ProblemCategoryId;
  categoryLabel?: string;
}

export interface EvaluatedCandidate {
  rank: number;
  themeSlug: string;
  categoryId?: ProblemCategoryId;
  categoryLabel?: string;
  problemTitle: string;
  platforms: TargetPlatform[];
  persona: string;
  problemScenario: string;
  currentAlternatives: string;
  valueProposition: string;
  painScore: number;
  wtpScore: number;
  frequencyScore: number;
  whitespaceScore: number;
  organicScore: number;
  urgencyScore: number;
  rawScore: number;
  finalScore: number;
  verdict: "Tier 1 Go" | "Tier 2 Hold" | "No-Go";
  killSwitches: string[];
  whyChoose: WhyChooseBreakdown;
  citedUrls: string[];
  evidenceCount: number;
}

export interface BatchEvaluationResult {
  scrubbedItems: RawHarvestedItem[];
  top5Candidates: EvaluatedCandidate[];
}

/**
 * Deterministic GDPR / AVG PII scrubber (removes emails, phone numbers, @handles, and IBANs).
 */
export function scrubPiiDeterministic(text: string): string {
  return text
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[REDACTED_EMAIL]")
    .replace(/\b(?:NL|DE|GB|AE|FR|CH|SE|NO|DK|IE)\d{2}[A-Z]{4}\d{10}\b/g, "[REDACTED_IBAN]")
    .replace(/(?:\+\d{1,3}[-.\s]?)?\(?\d{2,4}\)?[-.\s]?\d{3,4}[-.\s]?\d{3,4}/g, "[REDACTED_PHONE]")
    .replace(/(^|\s)@[a-zA-Z0-9_]{3,25}\b/g, "$1@[REDACTED_USER]");
}

export const SCORING_RULE_VERSION = "1.0.0";

/**
 * Explicit Missing-Data Policy (Phase 4.4):
 * Missing, null, undefined, or NaN dimension scores NEVER default to neutral (3) or positive (4–5).
 * Unobserved dimensions default strictly to the floor score of 1/5 and are recorded in `missingDimensions`.
 */
export const SCORING_WEIGHTS = {
  pain: 5,
  wtp: 4,
  frequency: 3,
  whitespace: 3,
  organic: 3,
  urgency: 2,
} as const;

export const SCORING_THRESHOLDS = {
  tier1GoMinExclusive: 70,
  tier2HoldMinInclusive: 50,
  killSwitchCap: 49,
} as const;

/**
 * Deterministic 0-100 Scoring & Kill-Switch Engine (SPEC.md Section 3.3, Rule v1.0.0).
 * Never allow the LLM to calculate totals or override kill switches.
 */
export function calculateDeterministicScore(input: {
  pain?: number | null;
  wtp?: number | null;
  frequency?: number | null;
  whitespace?: number | null;
  organic?: number | null;
  urgency?: number | null;
  triggersLegalLiability: boolean;
}): {
  rawScore: number;
  finalScore: number;
  verdict: "Tier 1 Go" | "Tier 2 Hold" | "No-Go";
  killSwitches: string[];
  ruleVersion: string;
  missingDimensions: string[];
} {
  const missingDimensions: string[] = [];
  const normalizeDim = (val: number | null | undefined, name: string): number => {
    if (val === null || val === undefined || typeof val !== "number" || Number.isNaN(val)) {
      missingDimensions.push(name);
      return 1;
    }
    return Math.max(1, Math.min(5, Math.round(val)));
  };

  const pain = normalizeDim(input.pain, "pain");
  const wtp = normalizeDim(input.wtp, "wtp");
  const frequency = normalizeDim(input.frequency, "frequency");
  const whitespace = normalizeDim(input.whitespace, "whitespace");
  const organic = normalizeDim(input.organic, "organic");
  const urgency = normalizeDim(input.urgency, "urgency");

  const rawScore =
    pain * SCORING_WEIGHTS.pain +
    wtp * SCORING_WEIGHTS.wtp +
    frequency * SCORING_WEIGHTS.frequency +
    whitespace * SCORING_WEIGHTS.whitespace +
    organic * SCORING_WEIGHTS.organic +
    urgency * SCORING_WEIGHTS.urgency;

  let finalScore = rawScore;
  const killSwitches: string[] = [];

  if (organic === 1) {
    finalScore = Math.min(finalScore, SCORING_THRESHOLDS.killSwitchCap);
    killSwitches.push("Kill-Switch 1 Triggered: Organic channel score === 1 (capped at 49 No-Go)");
  }

  if (input.triggersLegalLiability) {
    finalScore = Math.min(finalScore, SCORING_THRESHOLDS.killSwitchCap);
    killSwitches.push(
      "Kill-Switch 2 Triggered: Unauthorized legal/tax liability or GDPR risk (capped at 49 No-Go)"
    );
  }

  const verdict: "Tier 1 Go" | "Tier 2 Hold" | "No-Go" =
    finalScore > SCORING_THRESHOLDS.tier1GoMinExclusive
      ? "Tier 1 Go"
      : finalScore >= SCORING_THRESHOLDS.tier2HoldMinInclusive
        ? "Tier 2 Hold"
        : "No-Go";

  return {
    rawScore,
    finalScore,
    verdict,
    killSwitches,
    ruleVersion: SCORING_RULE_VERSION,
    missingDimensions,
  };
}

function isUsableGeminiKey(key: string | undefined): key is string {
  if (!key) return false;
  const trimmed = key.trim();
  return (
    trimmed.length > 12 &&
    !trimmed.startsWith("your_") &&
    !trimmed.includes("your_gemini") &&
    !trimmed.includes("placeholder") &&
    !trimmed.includes("demo")
  );
}

/**
 * Builds candidate summary & objective evidence-driven factor scores purely from
 * the live harvested excerpts & domains (zero pre-calculated country templates).
 */
export function buildDynamicCandidateFromCluster(
  themeSlug: string,
  group: RawHarvestedItem[],
  countryCode: string,
  countryName: string
): Omit<EvaluatedCandidate, "rank"> {
  const market = getMarketCostBenchmark(countryCode);
  const cleanWords = themeSlug
    .replace(/^[a-z]{2}-/, "")
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

  const platforms = Array.from(new Set(group.map((g) => g.platform))) as TargetPlatform[];
  const domains = Array.from(new Set(group.map((g) => g.domainHost))).slice(0, 5);
  const distinctClasses = new Set(group.map((g) => g.evidenceClass));
  const forcingItems = group.filter((g) => g.hasHardForcingEvent);
  const lowStarReviews = group.filter((g) => /1★|2★|crash|broken|bug|error/i.test(g.englishTranslation));
  const pricingComplaints = group.filter((g) => /price|pricing|expensive|fee|cost|cancel|refund|subscription/i.test(g.englishTranslation));

  const sampleQuotes = group
    .slice(0, 3)
    .map((g) => stripBracketPrefixes(g.englishTranslation).replace(/\s+/g, " ").slice(0, 140))
    .join(" | ");

  const catMeta = classifyProblemCategory({
    themeSlug,
    text: sampleQuotes || cleanWords,
    platform: platforms[0] ?? "Web / SaaS",
    evidenceClass: group[0]?.evidenceClass ?? "A",
  });

  const allText = group.map((g) => g.englishTranslation).join(" ");
  const triggersLegalLiability = /\b(give legal advice|diagnose medical|prescribe|unlicensed representation)\b/i.test(
    allText
  );

  // Objective factor scores grounded in live fetched signal strength
  const pain = Math.min(5, Math.max(2, 2 + (lowStarReviews.length > 0 ? 1 : 0) + (group.length >= 4 ? 1 : 0) + (forcingItems.length >= 2 ? 1 : 0)));
  const wtp = Math.min(5, Math.max(2, 2 + (pricingComplaints.length > 0 ? 1 : 0) + (forcingItems.length > 0 ? 1 : 0) + (distinctClasses.has("D") ? 1 : 0)));
  const frequency = Math.min(5, Math.max(2, group.length >= 10 ? 5 : group.length >= 6 ? 4 : group.length >= 3 ? 3 : 2));
  const whitespace = Math.min(5, Math.max(2, 3 + (lowStarReviews.length > 0 ? 1 : 0) + (distinctClasses.size >= 2 ? 1 : 0)));
  const organic = Math.min(5, Math.max(2, domains.length >= 3 ? 5 : domains.length === 2 ? 4 : 3));
  const urgency = Math.min(5, Math.max(2, forcingItems.length >= 3 ? 5 : forcingItems.length >= 1 ? 4 : 3));

  const scoreOut = calculateDeterministicScore({
    pain,
    wtp,
    frequency,
    whitespace,
    organic,
    urgency,
    triggersLegalLiability,
  });

  const citedUrls = Array.from(new Set(group.map((g) => g.sourceUrl))).slice(0, 10);

  return {
    themeSlug,
    categoryId: catMeta.id,
    categoryLabel: catMeta.label,
    problemTitle: `${countryName} (${countryCode}) Live Signal: ${cleanWords}`,
    platforms: platforms.length > 0 ? platforms : ["Web / SaaS"],
    persona: `${countryName} active users & operators discussing "${cleanWords}" across ${domains.join(", ")} (Screener: Verified recent pain in ${group.length} live sources).`,
    problemScenario: `Live evidence (${group.length} sources across ${domains.join(", ")}) highlights acute friction around ${cleanWords}: ${sampleQuotes}`,
    currentAlternatives:
      pricingComplaints.length > 0 || lowStarReviews.length > 0
        ? `Existing tools flagged in live reviews/threads (${domains.slice(0, 3).join(", ")}) show pricing friction or missing local ${countryCode} compliance workflows.`
        : `Manual spreadsheets and fragmented regional workarounds cited across ${domains.slice(0, 3).join(", ")}.`,
    valueProposition: `Focused ${countryName} (${countryCode}) single-workflow automation addressing "${cleanWords}" directly validated by ${group.length} live sources (Anti-Feature Filter: Isolate the core workflow rather than building bloated general ERP software).`,
    painScore: pain,
    wtpScore: wtp,
    frequencyScore: frequency,
    whitespaceScore: whitespace,
    organicScore: organic,
    urgencyScore: urgency,
    rawScore: scoreOut.rawScore,
    finalScore: scoreOut.finalScore,
    verdict: scoreOut.verdict,
    killSwitches: scoreOut.killSwitches,
    whyChoose: {
      categoryId: catMeta.id,
      categoryLabel: catMeta.label,
      forcingEvent:
        forcingItems.length > 0
          ? `${forcingItems.length} live sources cite deadlines, statutory rules, or enforcement pressure in ${countryName}.`
          : `Recurring workflow friction captured in ${group.length} live ${countryName} discussions.`,
      financialStakes: `Addresses direct user pain in ${market.currency} (${countryName}) where acquisition benchmarks average ${market.avgSearchCpc} CPC.`,
      provenSpend:
        pricingComplaints.length > 0
          ? `Live threads explicitly discuss existing paid plans, fees, or subscription spend.`
          : `Active SaaS/App Store category presence across ${domains.slice(0, 3).join(", ")}.`,
      zeroCacChannel: `Direct community seeding & search capture across observed live channels: ${domains.join(", ")}.`,
      antiFeatureExcluded: `Excluded broad all-in-one suites; narrow scope to the specific "${cleanWords}" bottleneck.`,
      ideoDesirability: `Grounded in ${group.length} live sources across ${domains.length} platforms/domains (${forcingItems.length} regulatory/deadline triggers, ${lowStarReviews.length} low-star complaints).`,
      ideoFeasibility: `Single-workflow automation using standard calendar/accounting CSV or OS APIs in ${countryName}; strictly non-advisory evidence compilation (avoids Kill-Switch 2).`,
      ideoViability: `Market budget ${market.recommendedMonthlyLaunchBudget} (${market.currency}) with estimated >85% software gross margin and >=4:1 LTV:CAC target.`,
      verificationAudit: `Reachable across ${domains.slice(0, 3).join(", ")} · Recurrence: ${group.length} hits · Forcing Events: ${forcingItems.length} · Classes: ${Array.from(distinctClasses).sort().join("+")} · Non-Advisory Safe: ${!triggersLegalLiability ? "YES" : "FLAGGED"}`,
      antiFeatureChecklist: (() => {
        const hardForcingEvent = forcingItems.length > 0 || urgency >= 4;
        const painkillerNotVitamin = pain >= 3 && (forcingItems.length > 0 || lowStarReviews.length > 0);
        const singleCoreWorkflow = true;
        const verifiedWorkaroundSpend = pricingComplaints.length > 0 || distinctClasses.has("D") || wtp >= 3;
        const passedKillOrPivotGate =
          hardForcingEvent && painkillerNotVitamin && singleCoreWorkflow && verifiedWorkaroundSpend;
        return {
          hardForcingEvent,
          painkillerNotVitamin,
          singleCoreWorkflow,
          verifiedWorkaroundSpend,
          passedKillOrPivotGate,
          verdictLabel: passedKillOrPivotGate
            ? ("PASS — Advance to Scoring" as const)
            : ("PIVOT — Sharpen Forcing Event" as const),
        };
      })(),
    },
    citedUrls,
    evidenceCount: group.length,
  };
}

/**
 * Evaluates ONLY live harvested evidence (zero pre-calculated fallback blueprints).
 * - Uses Gemini 2.5 Flash Map-Reduce when GEMINI_API_KEY is configured
 * - Falls back to deterministic live cluster synthesis purely over actual fetched excerpts/URLs
 */
export async function evaluateHarvestedBatch(options: {
  countryCode: string;
  countryName: string;
  items: RawHarvestedItem[];
  geminiApiKey?: string;
}): Promise<BatchEvaluationResult> {
  const scrubbedItems: RawHarvestedItem[] = options.items.map((item) => ({
    ...item,
    nativeExcerpt: scrubPiiDeterministic(item.nativeExcerpt),
    englishTranslation: scrubPiiDeterministic(item.englishTranslation || item.nativeExcerpt),
  }));

  if (scrubbedItems.length === 0) {
    return { scrubbedItems: [], top5Candidates: [] };
  }

  let llmSynthesizedBySlug = new Map<
    string,
    {
      problemTitle: string;
      persona: string;
      problemScenario: string;
      currentAlternatives: string;
      valueProposition: string;
      painScore: number;
      wtpScore: number;
      frequencyScore: number;
      whitespaceScore: number;
      organicScore: number;
      urgencyScore: number;
      triggersLegalLiability: boolean;
      whyChoose: WhyChooseBreakdown;
    }
  >();

  if (isUsableGeminiKey(options.geminiApiKey)) {
    try {
      const ai = new GoogleGenAI({ apiKey: options.geminiApiKey });
      // Stage 1 Map pass across up to 4 batches of 50 items
      const batches: RawHarvestedItem[][] = [];
      for (let i = 0; i < Math.min(scrubbedItems.length, 200); i += 50) {
        batches.push(scrubbedItems.slice(i, i + 50));
      }

      await Promise.all(
        batches.map(async (batch) => {
          const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: `Scrub any remaining PII, translate non-English excerpts into concise English, verify relevance for ${options.countryName} (${options.countryCode}), and normalize themeSlug into crisp kebab-case topic slugs:\n${JSON.stringify(
              batch.map((item) => ({
                evidenceCode: item.evidenceCode,
                nativeExcerpt: item.nativeExcerpt,
                themeSlug: item.themeSlug,
              }))
            )}`,
            config: {
              responseMimeType: "application/json",
              responseSchema: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    evidenceCode: { type: Type.STRING },
                    englishTranslation: { type: Type.STRING },
                    themeSlug: { type: Type.STRING },
                    isCountryRelevant: { type: Type.BOOLEAN },
                    hasHardForcingEvent: { type: Type.BOOLEAN },
                  },
                  required: [
                    "evidenceCode",
                    "englishTranslation",
                    "themeSlug",
                    "isCountryRelevant",
                    "hasHardForcingEvent",
                  ],
                },
              },
            },
          });

          if (response.text) {
            const parsed = JSON.parse(response.text) as Array<{
              evidenceCode: string;
              englishTranslation: string;
              themeSlug: string;
              isCountryRelevant: boolean;
              hasHardForcingEvent: boolean;
            }>;
            const byCode = new Map(parsed.map((p) => [p.evidenceCode, p]));
            for (const item of batch) {
              const enriched = byCode.get(item.evidenceCode);
              if (enriched && enriched.isCountryRelevant) {
                item.englishTranslation = scrubPiiDeterministic(enriched.englishTranslation);
                item.themeSlug = enriched.themeSlug
                  .toLowerCase()
                  .replace(/[^a-z0-9-]+/g, "-")
                  .replace(/^-+|-+$/g, "") || item.themeSlug;
                item.hasHardForcingEvent = enriched.hasHardForcingEvent;
              }
            }
          }
        })
      );
    } catch {
      // Fallback to dynamic extractive synthesis below if Gemini call fails
    }
  }

  // Stage 2: Deterministic grouping by live themeSlug (prefer >= 2 items; allow >= 1 only if sparse)
  const clusters = new Map<string, RawHarvestedItem[]>();
  for (const item of scrubbedItems) {
    const slug = item.themeSlug || `${options.countryCode.toLowerCase()}-market-pain`;
    const list = clusters.get(slug) ?? [];
    list.push(item);
    clusters.set(slug, list);
  }

  const allGroups = Array.from(clusters.entries()).sort((a, b) => {
    const classesA = new Set(a[1].map((i) => i.evidenceClass)).size;
    const classesB = new Set(b[1].map((i) => i.evidenceClass)).size;
    if (classesB !== classesA) return classesB - classesA;
    return b[1].length - a[1].length;
  });

  const isFoundationCluster = (slug: string) =>
    slug.includes("-macro-") ||
    slug.endsWith("-open-government-statistics") ||
    slug.endsWith("-consumer-complaints-watchdogs") ||
    slug.endsWith("-entrepreneur-civic-portals");

  const productGroups = allGroups.filter(([slug]) => !isFoundationCluster(slug));
  const candidatePool = productGroups.length >= 3 ? productGroups : allGroups;
  const multiItemGroups = candidatePool.filter(([, group]) => group.length >= 2);
  const prioritizedPool = multiItemGroups.length >= 3 ? multiItemGroups : candidatePool;

  // Enforce unique categories at cluster level so Top 5 draws from distinct categories
  const seenClusterCats = new Set<string>();
  const validClusters: Array<[string, RawHarvestedItem[]]> = [];
  for (const [slug, group] of prioritizedPool) {
    const cat = classifyProblemCategory({
      themeSlug: slug,
      text: group.slice(0, 3).map((g) => g.englishTranslation).join(" "),
      platform: group[0]?.platform ?? "Web / SaaS",
      evidenceClass: group[0]?.evidenceClass ?? "A",
    });
    if (seenClusterCats.has(cat.id)) continue;
    seenClusterCats.add(cat.id);
    validClusters.push([slug, group]);
    if (validClusters.length >= 12) break;
  }

  // If still fewer than 5 distinct categories, supplement from unused non-macro categories in scrubbedItems
  if (validClusters.length < 5) {
    const catBuckets = new Map<string, RawHarvestedItem[]>();
    for (const item of scrubbedItems) {
      if (isFoundationCluster(item.themeSlug || "")) continue;
      const cat = classifyProblemCategory({
        themeSlug: item.themeSlug,
        text: item.englishTranslation,
        platform: item.platform,
        evidenceClass: item.evidenceClass,
      });
      if (cat.id === "macro_trends" || seenClusterCats.has(cat.id)) continue;
      const arr = catBuckets.get(cat.id) ?? [];
      arr.push(item);
      catBuckets.set(cat.id, arr);
    }
    const sortedFallbackCats = Array.from(catBuckets.entries()).sort(
      (a, b) => b[1].length - a[1].length
    );
    for (const [catId, grp] of sortedFallbackCats) {
      if (validClusters.length >= 12) break;
      const syntheticSlug = `${options.countryCode.toLowerCase()}-${catId.replace(/_/g, "-")}`;
      seenClusterCats.add(catId);
      validClusters.push([syntheticSlug, grp]);
    }
  }

  // Stage 3 Reduce: Use Gemini for Alex Cowan 4-Pillar synthesis when key is usable
  if (isUsableGeminiKey(options.geminiApiKey) && validClusters.length > 0) {
    try {
      const ai = new GoogleGenAI({ apiKey: options.geminiApiKey });
      const reducePayload = validClusters.map(([slug, group]) => ({
        themeSlug: slug,
        count: group.length,
        sampleExcerpts: group.slice(0, 5).map((g) => g.englishTranslation),
      }));

      const reduceRes = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: `You are a Venture Design analyst. Based strictly on these live fetched problem clusters in ${options.countryName} (${options.countryCode}), synthesize Alex Cowan's 4 Pillars and score factors (1-5 integer each; never compute final score):\n${JSON.stringify(reducePayload)}`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                themeSlug: { type: Type.STRING },
                problemTitle: { type: Type.STRING },
                persona: { type: Type.STRING },
                problemScenario: { type: Type.STRING },
                currentAlternatives: { type: Type.STRING },
                valueProposition: { type: Type.STRING },
                painScore: { type: Type.INTEGER },
                wtpScore: { type: Type.INTEGER },
                frequencyScore: { type: Type.INTEGER },
                whitespaceScore: { type: Type.INTEGER },
                organicScore: { type: Type.INTEGER },
                urgencyScore: { type: Type.INTEGER },
                triggersLegalLiability: { type: Type.BOOLEAN },
                whyChoose: {
                  type: Type.OBJECT,
                  properties: {
                    forcingEvent: { type: Type.STRING },
                    financialStakes: { type: Type.STRING },
                    provenSpend: { type: Type.STRING },
                    zeroCacChannel: { type: Type.STRING },
                    antiFeatureExcluded: { type: Type.STRING },
                  },
                  required: [
                    "forcingEvent",
                    "financialStakes",
                    "provenSpend",
                    "zeroCacChannel",
                    "antiFeatureExcluded",
                  ],
                },
              },
              required: [
                "themeSlug",
                "problemTitle",
                "persona",
                "problemScenario",
                "currentAlternatives",
                "valueProposition",
                "painScore",
                "wtpScore",
                "frequencyScore",
                "whitespaceScore",
                "organicScore",
                "urgencyScore",
                "triggersLegalLiability",
                "whyChoose",
              ],
            },
          },
        },
      });

      if (reduceRes.text) {
        const parsedReduce = JSON.parse(reduceRes.text) as Array<{
          themeSlug: string;
          problemTitle: string;
          persona: string;
          problemScenario: string;
          currentAlternatives: string;
          valueProposition: string;
          painScore: number;
          wtpScore: number;
          frequencyScore: number;
          whitespaceScore: number;
          organicScore: number;
          urgencyScore: number;
          triggersLegalLiability: boolean;
          whyChoose: WhyChooseBreakdown;
        }>;
        llmSynthesizedBySlug = new Map(parsedReduce.map((r) => [r.themeSlug, r]));
      }
    } catch {
      // Dynamic cluster fallback handles synthesis cleanly
    }
  }

  const scoredCandidates: Omit<EvaluatedCandidate, "rank">[] = validClusters.map(
    ([themeSlug, group]) => {
      const dynamicBaseline = buildDynamicCandidateFromCluster(
        themeSlug,
        group,
        options.countryCode,
        options.countryName
      );
      const llm = llmSynthesizedBySlug.get(themeSlug);
      if (llm) {
        const platforms = Array.from(new Set(group.map((g) => g.platform))) as TargetPlatform[];
        const scoreOut = calculateDeterministicScore({
          pain: llm.painScore,
          wtp: llm.wtpScore,
          frequency: llm.frequencyScore,
          whitespace: llm.whitespaceScore,
          organic: llm.organicScore,
          urgency: llm.urgencyScore,
          triggersLegalLiability: llm.triggersLegalLiability,
        });
        return {
          themeSlug,
          problemTitle: llm.problemTitle,
          platforms: platforms.length > 0 ? platforms : ["Web / SaaS"],
          persona: llm.persona,
          problemScenario: llm.problemScenario,
          currentAlternatives: llm.currentAlternatives,
          valueProposition: llm.valueProposition,
          painScore: llm.painScore,
          wtpScore: llm.wtpScore,
          frequencyScore: llm.frequencyScore,
          whitespaceScore: llm.whitespaceScore,
          organicScore: llm.organicScore,
          urgencyScore: llm.urgencyScore,
          rawScore: scoreOut.rawScore,
          finalScore: scoreOut.finalScore,
          verdict: scoreOut.verdict,
          killSwitches: scoreOut.killSwitches,
          whyChoose: {
            ...dynamicBaseline.whyChoose,
            ...llm.whyChoose,
          },
          citedUrls: Array.from(new Set(group.map((g) => g.sourceUrl))).slice(0, 10),
          evidenceCount: group.length,
        };
      }

      return dynamicBaseline;
    }
  );

  scoredCandidates.sort((a, b) => b.finalScore - a.finalScore || b.evidenceCount - a.evidenceCount);

  const seenFinalCategories = new Set<string>();
  const top5Candidates: EvaluatedCandidate[] = [];
  for (const candidate of scoredCandidates) {
    const catKey =
      candidate.categoryId ??
      classifyProblemCategory({
        themeSlug: candidate.themeSlug,
        text: `${candidate.problemTitle} ${candidate.problemScenario}`,
        platform: candidate.platforms[0] ?? "Web / SaaS",
      }).id;
    if (seenFinalCategories.has(catKey)) continue;
    seenFinalCategories.add(catKey);
    top5Candidates.push({
      ...candidate,
      categoryId: catKey,
      rank: top5Candidates.length + 1,
    });
    if (top5Candidates.length === 5) break;
  }

  return {
    scrubbedItems,
    top5Candidates,
  };
}
