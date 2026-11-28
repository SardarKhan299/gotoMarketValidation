import {
  GATE_THRESHOLDS,
  type AutoLookupStatus,
  type FeasibilityAutoSignals,
  type IosAppSnapshot,
} from "@/lib/feasibility/zeroCostGate";

const DAY_MS = 86_400_000;

const FORUM_HOST_PATTERN =
  /(^|\.)(reddit\.com|quora\.com|stackexchange\.com|stackoverflow\.com|news\.ycombinator\.com|ycombinator\.com|indiehackers\.com|producthunt\.com|discourse|forum|forums|community|tweakers\.net|gutefrage\.net|answers\.)/i;

const LOW_STAR_PATTERN = /(1★|2★|\b[12]-?star\b|\bone[- ]star\b|\btwo[- ]star\b)/i;

interface ItunesSearchResultItem {
  trackName?: string;
  sellerName?: string;
  averageUserRating?: number;
  userRatingCount?: number;
  currentVersionReleaseDate?: string;
  formattedPrice?: string;
  trackViewUrl?: string;
}

export function parseItunesSearchResults(
  json: { results?: ItunesSearchResultItem[] } | null | undefined,
  nowMs: number = Date.now(),
  limit = 5
): IosAppSnapshot[] {
  const T = GATE_THRESHOLDS;
  const items = Array.isArray(json?.results) ? json!.results! : [];
  return items
    .filter((r) => typeof r.trackName === "string" && r.trackName.trim())
    .slice(0, limit)
    .map((r) => {
      const rating = typeof r.averageUserRating === "number" ? Math.round(r.averageUserRating * 10) / 10 : null;
      const updatedMs = r.currentVersionReleaseDate ? Date.parse(r.currentVersionReleaseDate) : NaN;
      const daysSinceUpdate = Number.isNaN(updatedMs) ? null : Math.max(0, Math.floor((nowMs - updatedMs) / DAY_MS));
      const isLowRated = rating !== null && rating < T.iosMaxWeakRating;
      const isStale = daysSinceUpdate !== null && daysSinceUpdate >= T.iosStaleDays;
      return {
        name: r.trackName!.trim().slice(0, 120),
        seller: r.sellerName?.trim().slice(0, 120) || null,
        rating,
        ratingCount: typeof r.userRatingCount === "number" ? r.userRatingCount : null,
        lastUpdatedIso: Number.isNaN(updatedMs) ? null : new Date(updatedMs).toISOString(),
        daysSinceUpdate,
        price: r.formattedPrice?.trim() || null,
        url: typeof r.trackViewUrl === "string" && /^https:\/\//.test(r.trackViewUrl) ? r.trackViewUrl : null,
        isWeak: isLowRated || isStale,
      };
    });
}

/** Majority of top apps weak => true; majority strong => false; fewer than 2 apps => null. */
export function summarizeIosWeakness(apps: IosAppSnapshot[]): boolean | null {
  if (apps.length < 2) return null;
  const weak = apps.filter((a) => a.isWeak).length;
  return weak * 2 >= apps.length + (apps.length % 2 === 0 ? 0 : 1) ? true : weak === 0 || weak * 2 < apps.length ? false : null;
}

export async function fetchIosTopApps(options: {
  keyword: string;
  appStoreCountryCode: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  nowMs?: number;
}): Promise<{ status: AutoLookupStatus; apps: IosAppSnapshot[]; error?: string }> {
  const keyword = options.keyword.trim();
  if (!keyword) return { status: "skipped", apps: [] };
  const fetcher = options.fetchImpl ?? fetch;
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(keyword)}&country=${encodeURIComponent(
    options.appStoreCountryCode.toLowerCase()
  )}&entity=software&limit=5`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 6000);
  try {
    const res = await fetcher(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; GTMValidationEngine/2.0; Feasibility Gate)",
        Accept: "application/json",
      },
    });
    if (!res.ok) return { status: "failed", apps: [], error: `HTTP ${res.status}` };
    const json = (await res.json()) as { results?: ItunesSearchResultItem[] };
    const apps = parseItunesSearchResults(json, options.nowMs ?? Date.now());
    return { status: apps.length ? "ok" : "empty", apps };
  } catch (err) {
    const name = err instanceof Error ? err.name : "Error";
    return { status: "failed", apps: [], error: name === "AbortError" ? "Timed out" : name };
  } finally {
    clearTimeout(timer);
  }
}

function safeHost(url: string): string | null {
  try {
    return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return null;
  }
}

export interface AutoSignalInputs {
  targetKeyword: string;
  countryIso2: string;
  citedUrls: string[];
  candidateEvidence: Array<{ sourceUrl: string; domainHost: string; nativeExcerpt: string; platform: string }>;
  competitorAudits: Array<{ incumbentName: string; platform: string }>;
  ios: { status: AutoLookupStatus; apps: IosAppSnapshot[]; error?: string };
  benchmarkSearchCpc: string | null;
  nowIso?: string;
}

const KEYWORD_STOP_WORDS = new Set(["app", "apps", "tool", "software", "the", "and", "for", "with", "saas"]);

export function computeAutoSignals(input: AutoSignalInputs): FeasibilityAutoSignals {
  const T = GATE_THRESHOLDS;

  // Web supply proxy: share of forum / Q&A hosts among unique harvested source hosts
  const hosts = new Set<string>();
  for (const u of input.citedUrls) {
    const h = safeHost(u);
    if (h) hosts.add(h);
  }
  for (const e of input.candidateEvidence) {
    const h = e.domainHost?.toLowerCase().replace(/^www\./, "") || safeHost(e.sourceUrl);
    if (h && !h.startsWith("internal")) hosts.add(h);
  }
  const hostList = Array.from(hosts);
  const forumHosts = hostList.filter((h) => FORUM_HOST_PATTERN.test(h)).length;
  const forumHostShare = hostList.length ? forumHosts / hostList.length : null;
  let webWeakSupplyAuto: boolean | null = null;
  if (hostList.length >= T.minHostsForSupplyProxy && forumHostShare !== null) {
    if (forumHostShare >= T.forumWeakSupplyShare) webWeakSupplyAuto = true;
    else if (forumHostShare < T.forumStrongSupplyShare) webWeakSupplyAuto = false;
  }

  // Low-star complaint mining from harvested review evidence
  const lowStar = input.candidateEvidence.filter((e) => LOW_STAR_PATTERN.test(e.nativeExcerpt));
  const topComplaintSamples = lowStar.slice(0, 3).map((e) => e.nativeExcerpt.slice(0, 200));

  // Android ASO title gap: do audited Android competitor titles contain the core keyword tokens?
  const tokens = input.targetKeyword
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !KEYWORD_STOP_WORDS.has(w));
  const androidTitles = input.competitorAudits
    .filter((c) => /android/i.test(c.platform))
    .map((c) => c.incumbentName.toLowerCase());
  let androidAsoGapAuto: boolean | null = null;
  if (androidTitles.length >= 2 && tokens.length > 0) {
    const anyTargets = androidTitles.some((title) => tokens.some((t) => title.includes(t)));
    androidAsoGapAuto = !anyTargets;
  }

  return {
    computedAt: input.nowIso ?? new Date().toISOString(),
    targetKeyword: input.targetKeyword,
    countryIso2: input.countryIso2.toUpperCase(),
    iosLookupStatus: input.ios.status,
    iosLookupError: input.ios.error ?? null,
    iosTopApps: input.ios.apps,
    iosWeakCompetitionAuto: summarizeIosWeakness(input.ios.apps),
    lowStarReviewCount: lowStar.length,
    topComplaintSamples,
    supplyHostsChecked: hostList.length,
    forumHostShare: forumHostShare === null ? null : Math.round(forumHostShare * 100) / 100,
    webWeakSupplyAuto,
    androidTitlesChecked: androidTitles.length,
    androidAsoGapAuto,
    benchmarkSearchCpc: input.benchmarkSearchCpc,
  };
}
