import type { MarketCapability } from "@/lib/capabilities/markets";

export type WorstFeedStatus = "ok" | "empty" | "failed";

export interface WorstAppReviewItem {
  id: string;
  rank: number;
  appName: string;
  packageId: string;
  platform: "Android" | "iOS";
  stars: 1 | 2;
  reviewText: string;
  date: string | null;
  storeUrl: string;
  source: "Google Play" | "Apple App Store";
}

export interface WorstAppItem {
  id: string;
  rank: number;
  name: string;
  packageId: string;
  developer: string;
  rating: number;
  ratingLabel: string;
  painSignal: string;
  iconUrl: string | null;
  storeUrl: string;
  platform: "Android" | "iOS";
  source: "Google Play" | "Apple App Store";
}

export interface WorstWebIdeaItem {
  id: string;
  rank: number;
  title: string;
  subtitle: string;
  url: string;
  discussionUrl: string | null;
  signalBadge: string;
  category: "Zero-Traction Launch" | "Failed / Post-Mortem";
  source: "Hacker News (Show HN)" | "Hacker News Post-Mortems";
  publishedAt: string | null;
}

export interface LowSearchKeywordItem {
  id: string;
  rank: number;
  keyword: string;
  wordCount: number;
  tailTier: "Ultra Long-Tail" | "Low-Volume Niche" | "Zero-Traction Query";
  reason: string;
  searchUrl: string;
  source: "Google Autocomplete" | "Hacker News (Ask HN)";
}

export interface WorstSignalsResponse {
  country: {
    code: string;
    iso2: string;
    name: string;
    region: string;
    tier: number;
    currency: string;
  };
  fetchedAt: string;
  sourceStatus: {
    worstReviews: WorstFeedStatus;
    worstApps: WorstFeedStatus;
    worstWebIdeas: WorstFeedStatus;
    lowSearchKeywords: WorstFeedStatus;
  };
  worstReviews: WorstAppReviewItem[];
  worstApps: WorstAppItem[];
  worstWebIdeas: WorstWebIdeaItem[];
  lowSearchKeywords: LowSearchKeywordItem[];
}

const REQUEST_HEADERS: Record<string, string> = {
  "User-Agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  Accept: "application/json, text/html, application/xml, text/plain, */*",
  "Accept-Language": "en-US,en;q=0.9",
};

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#x2F;/g, "/")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseGooglePlaySearchAppsWithRatings(
  html: string
): Array<{
  packageId: string;
  name: string;
  developer: string;
  rating: number;
  iconUrl: string | null;
  storeUrl: string;
}> {
  const out: Array<{
    packageId: string;
    name: string;
    developer: string;
    rating: number;
    iconUrl: string | null;
    storeUrl: string;
  }> = [];
  const seen = new Set<string>();
  const linkRegex = /href="\/store\/apps\/details\?id=([a-zA-Z0-9._]+)"[^>]*>([\s\S]{0,1800}?)<\/a>/g;

  for (const match of html.matchAll(linkRegex)) {
    const packageId = match[1];
    if (!packageId || seen.has(packageId)) continue;
    const snippet = match[2] ?? "";

    const ratingMatch = snippet.match(/aria-label="Rated ([0-9.]+) stars/i);
    if (!ratingMatch) continue;
    const rating = Number.parseFloat(ratingMatch[1]);
    if (!Number.isFinite(rating) || rating <= 0 || rating > 5) continue;

    const titleMatch =
      snippet.match(/<div[^>]*title="([^"]{2,90})"/) ||
      snippet.match(/<div[^>]*class="[^"]*Epkrse[^"]*"[^>]*>([^<]{2,90})<\/div>/) ||
      snippet.match(/<span[^>]*class="[^"]*DdYX5[^"]*"[^>]*>([^<]{2,90})<\/span>/) ||
      snippet.match(/alt="Icon image ([^"]{2,90})"/);
    const name = titleMatch ? decodeHtmlEntities(titleMatch[1]) : "";
    if (!name || name.length < 2) continue;

    seen.add(packageId);
    const iconMatch = snippet.match(/<img[^>]+src="(https:\/\/play-lh\.googleusercontent\.com\/[^"]+)"/);
    const devMatch = snippet.match(/<span[^>]*class="[^"]*wMUdtb[^"]*"[^>]*>([^<]{2,60})<\/span>/);

    out.push({
      packageId,
      name,
      developer: devMatch ? decodeHtmlEntities(devMatch[1]) : "Google Play",
      rating,
      iconUrl: iconMatch ? iconMatch[1] : null,
      storeUrl: `https://play.google.com/store/apps/details?id=${encodeURIComponent(packageId)}`,
    });
  }

  return out;
}

export function parseGooglePlayLowStarReviews(
  html: string,
  appMeta: { packageId: string; appName?: string }
): Omit<WorstAppReviewItem, "rank">[] {
  const out: Omit<WorstAppReviewItem, "rank">[] = [];
  const titleMatch = html.match(/<h1[^>]*>([\s\S]{1,140}?)<\/h1>/i);
  const resolvedAppName =
    appMeta.appName?.trim() ||
    (titleMatch ? decodeHtmlEntities(titleMatch[1].replace(/<[^>]+>/g, "")) : appMeta.packageId);

  const matches = [...html.matchAll(/<div class="h3YV2d">([\s\S]*?)<\/div>/g)];
  const seenText = new Set<string>();

  for (let i = 0; i < matches.length; i++) {
    const m = matches[i];
    const idx = m.index ?? 0;
    const before = html.slice(Math.max(0, idx - 4000), idx);
    const starsMatches = [...before.matchAll(/aria-label="Rated ([1-5]) stars/gi)];
    const star = starsMatches.length ? Number(starsMatches[starsMatches.length - 1][1]) : null;
    if (star !== 1 && star !== 2) continue;

    const cleanText = decodeHtmlEntities(m[1].replace(/<[^>]+>/g, ""));
    if (cleanText.length < 18) continue;
    const dedupKey = cleanText.slice(0, 60).toLowerCase();
    if (seenText.has(dedupKey)) continue;
    seenText.add(dedupKey);

    const dateMatches = [...before.matchAll(/<span class="bp9Aid">([^<]+)<\/span>/g)];
    const date = dateMatches.length ? decodeHtmlEntities(dateMatches[dateMatches.length - 1][1]) : null;

    out.push({
      id: `rev_${appMeta.packageId}_${i + 1}`,
      appName: resolvedAppName,
      packageId: appMeta.packageId,
      platform: "Android",
      stars: star,
      reviewText: cleanText.slice(0, 280),
      date,
      storeUrl: `https://play.google.com/store/apps/details?id=${encodeURIComponent(appMeta.packageId)}`,
      source: "Google Play",
    });
  }

  return out;
}

export function parseHnWorstWebIdeas(
  json: {
    hits?: Array<{
      objectID?: string;
      title?: string;
      url?: string;
      points?: number;
      num_comments?: number;
      created_at?: string;
    }>;
  } | null | undefined,
  category: "Zero-Traction Launch" | "Failed / Post-Mortem",
  limit = 15
): Omit<WorstWebIdeaItem, "rank">[] {
  const hits = Array.isArray(json?.hits) ? json!.hits! : [];
  const out: Omit<WorstWebIdeaItem, "rank">[] = [];
  for (const h of hits) {
    if (out.length >= limit) break;
    const rawTitle = h.title?.trim();
    if (!rawTitle || rawTitle.length < 6) continue;
    const cleanTitle = rawTitle.replace(/^Show HN:\s*/i, "").trim();
    const hnUrl = h.objectID
      ? `https://news.ycombinator.com/item?id=${encodeURIComponent(h.objectID)}`
      : null;
    const url = h.url && /^https?:\/\//i.test(h.url) ? h.url : hnUrl || "https://news.ycombinator.com/";
    let host = "news.ycombinator.com";
    try {
      host = new URL(url).hostname.replace(/^www\./, "");
    } catch {}

    const pts = h.points ?? 0;
    const comments = h.num_comments ?? 0;
    out.push({
      id: `worst_web_${category === "Zero-Traction Launch" ? "zt" : "pm"}_${h.objectID ?? out.length + 1}`,
      title: cleanTitle,
      subtitle:
        category === "Zero-Traction Launch"
          ? `${host} · Launched on Show HN with ${comments} comments and ${pts} pts`
          : `${host} · ${pts} pts · ${comments} comments discussing failure/lessons`,
      url,
      discussionUrl: hnUrl,
      signalBadge:
        category === "Zero-Traction Launch" ? `${pts} pts · ${comments} comments` : "Post-Mortem / Failed",
      category,
      source:
        category === "Zero-Traction Launch"
          ? "Hacker News (Show HN)"
          : "Hacker News Post-Mortems",
      publishedAt: h.created_at ?? null,
    });
  }
  return out;
}

export function parseGoogleSuggestKeywords(
  payload: unknown,
  prefixLabel: string,
  countryIso2: string
): Omit<LowSearchKeywordItem, "rank">[] {
  if (!Array.isArray(payload) || !Array.isArray(payload[1])) return [];
  const suggestions = (payload[1] as unknown[])
    .filter((s): s is string => typeof s === "string" && s.trim().length >= 8)
    .map((s) => s.trim());

  // Prioritize deeper/longer-tail suggestions (typically lower volume & less crowded)
  const sorted = [...suggestions].sort((a, b) => b.split(/\s+/).length - a.split(/\s+/).length);
  return sorted.map((kw, idx) => {
    const wordCount = kw.split(/\s+/).filter(Boolean).length;
    const tailTier: LowSearchKeywordItem["tailTier"] =
      wordCount >= 6 ? "Ultra Long-Tail" : "Low-Volume Niche";
    return {
      id: `kw_gs_${prefixLabel}_${idx + 1}_${kw.toLowerCase().replace(/[^a-z0-9]+/g, "_").slice(0, 24)}`,
      keyword: kw,
      wordCount,
      tailTier,
      reason:
        wordCount >= 6
          ? `${wordCount}-word ultra long-tail query — narrow volume, low competition`
          : `${wordCount}-word niche autocomplete query — low-volume demand signal`,
      searchUrl: `https://www.google.com/search?q=${encodeURIComponent(kw)}&gl=${encodeURIComponent(countryIso2)}`,
      source: "Google Autocomplete",
    };
  });
}

async function fetchWithTimeout(
  url: string,
  fetchImpl: typeof fetch,
  timeoutMs = 6000
): Promise<Response | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      method: "GET",
      headers: REQUEST_HEADERS,
      signal: controller.signal,
    });
    return res.ok ? res : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// High-volume consumer & utility apps that reliably surface recent 1★–2★ reviews on Google Play
const REVIEW_SEED_PACKAGES: Array<{ packageId: string; appName: string }> = [
  { packageId: "com.facebook.katana", appName: "Facebook" },
  { packageId: "com.instagram.android", appName: "Instagram" },
  { packageId: "com.snapchat.android", appName: "Snapchat" },
  { packageId: "com.zhiliaoapp.musically", appName: "TikTok" },
  { packageId: "com.whatsapp", appName: "WhatsApp" },
  { packageId: "com.ubercab", appName: "Uber" },
  { packageId: "com.twitter.android", appName: "X (Twitter)" },
  { packageId: "com.microsoft.teams", appName: "Microsoft Teams" },
  { packageId: "com.linkedin.android", appName: "LinkedIn" },
  { packageId: "com.paypal.android.p2pmobile", appName: "PayPal" },
  { packageId: "com.spotify.music", appName: "Spotify" },
  { packageId: "com.netflix.mediaclient", appName: "Netflix" },
  { packageId: "com.amazon.mShop.android.shopping", appName: "Amazon Shopping" },
  { packageId: "com.discord", appName: "Discord" },
];

export async function fetchWorstSignals(options: {
  market: MarketCapability;
  fetchImpl?: typeof fetch;
}): Promise<WorstSignalsResponse> {
  const fetcher = options.fetchImpl ?? fetch;
  const { market } = options;
  const isoUpper = market.iso2.toUpperCase();

  // 1. Live Google Play search queries for low-rated apps across utilities, productivity, finance, games
  const playSearchUrls = [
    `https://play.google.com/store/search?q=utility+scanner+vpn+cleaner&c=apps&gl=${encodeURIComponent(isoUpper)}&hl=en`,
    `https://play.google.com/store/search?q=pdf+editor+notes+calendar+budget&c=apps&gl=${encodeURIComponent(isoUpper)}&hl=en`,
    `https://play.google.com/store/search?q=delivery+taxi+banking+wallet&c=apps&gl=${encodeURIComponent(isoUpper)}&hl=en`,
    `https://play.google.com/store/search?q=casual+puzzle+arcade+game&c=apps&gl=${encodeURIComponent(isoUpper)}&hl=en`,
  ];

  // 2. Live HN Algolia queries for failed / post-mortem & zero-traction Show HN web ideas
  const hnPostMortemUrl =
    "https://hn.algolia.com/api/v1/search?query=postmortem&tags=story&hitsPerPage=15";
  const hnZeroTractionUrl =
    "https://hn.algolia.com/api/v1/search_by_date?tags=show_hn&numericFilters=points<=2,num_comments=0&hitsPerPage=16";

  // 3. Live Autocomplete long-tail / low-volume keyword prefixes + HN zero-answer Ask HN
  const suggestQueries = [
    { label: "noapp", q: "why is there no app for " },
    { label: "alt", q: "free simple alternative to " },
    { label: "niche", q: "software for small local " },
    { label: "fix", q: "app that actually fixes " },
  ];
  const hnColdAskUrl =
    "https://hn.algolia.com/api/v1/search_by_date?tags=ask_hn&numericFilters=points<=2,num_comments=0&hitsPerPage=25";

  const [
    playSearchResults,
    hnPostMortemRes,
    hnZeroTractionRes,
    suggestResults,
    hnColdAskRes,
    reviewDetailResults,
  ] = await Promise.all([
    Promise.all(playSearchUrls.map((u) => fetchWithTimeout(u, fetcher, 6500))),
    fetchWithTimeout(hnPostMortemUrl, fetcher, 5500),
    fetchWithTimeout(hnZeroTractionUrl, fetcher, 5500),
    Promise.all(
      suggestQueries.map((sq) =>
        fetchWithTimeout(
          `https://duckduckgo.com/ac/?q=${encodeURIComponent(sq.q)}&type=list`,
          fetcher,
          5000
        )
      )
    ),
    fetchWithTimeout(hnColdAskUrl, fetcher, 5500),
    Promise.all(
      REVIEW_SEED_PACKAGES.map((pkg) =>
        fetchWithTimeout(
          `https://play.google.com/store/apps/details?id=${encodeURIComponent(pkg.packageId)}&hl=en&gl=${encodeURIComponent(isoUpper)}`,
          fetcher,
          6500
        )
      )
    ),
  ]);

  // Assemble Top 25 Worst / Low-Rated Apps (sorted lowest star rating first)
  const appMap = new Map<string, ReturnType<typeof parseGooglePlaySearchAppsWithRatings>[number]>();
  for (const res of playSearchResults) {
    if (!res) continue;
    const html = await res.text().catch(() => "");
    for (const app of parseGooglePlaySearchAppsWithRatings(html)) {
      if (!appMap.has(app.packageId)) {
        appMap.set(app.packageId, app);
      }
    }
  }
  const worstApps: WorstAppItem[] = [...appMap.values()]
    .sort((a, b) => a.rating - b.rating)
    .slice(0, 25)
    .map((app, idx) => ({
      id: `worst_app_${app.packageId}`,
      rank: idx + 1,
      name: app.name,
      packageId: app.packageId,
      developer: app.developer,
      rating: app.rating,
      ratingLabel: `${app.rating.toFixed(1)}★`,
      painSignal:
        app.rating < 3.8
          ? "Below 3.8★ gate — strong broken-incumbent gap"
          : app.rating < 4.2
            ? "Sub-4.2★ rating — vulnerable to focused UX wedge"
            : "Lowest-rated among queried category incumbents",
      iconUrl: app.iconUrl,
      storeUrl: app.storeUrl,
      platform: "Android",
      source: "Google Play",
    }));

  // Assemble Top 25 1★–2★ App Reviews (sorted 1★ first, then 2★)
  const rawReviews: Omit<WorstAppReviewItem, "rank">[] = [];
  for (let i = 0; i < reviewDetailResults.length; i++) {
    const res = reviewDetailResults[i];
    if (!res) continue;
    const html = await res.text().catch(() => "");
    rawReviews.push(...parseGooglePlayLowStarReviews(html, REVIEW_SEED_PACKAGES[i]));
  }
  const worstReviews: WorstAppReviewItem[] = rawReviews
    .sort((a, b) => a.stars - b.stars)
    .slice(0, 25)
    .map((r, idx) => ({ ...r, rank: idx + 1 }));

  // Assemble Top 25 Worst Web & SaaS Ideas (Zero-Traction Show HN + Failed/Post-Mortem)
  const webIdeaPool: Omit<WorstWebIdeaItem, "rank">[] = [];
  if (hnZeroTractionRes) {
    const json = await hnZeroTractionRes.json().catch(() => null);
    webIdeaPool.push(
      ...parseHnWorstWebIdeas(
        json as Parameters<typeof parseHnWorstWebIdeas>[0],
        "Zero-Traction Launch",
        15
      )
    );
  }
  if (hnPostMortemRes) {
    const json = await hnPostMortemRes.json().catch(() => null);
    webIdeaPool.push(
      ...parseHnWorstWebIdeas(
        json as Parameters<typeof parseHnWorstWebIdeas>[0],
        "Failed / Post-Mortem",
        14
      )
    );
  }
  const seenWebTitles = new Set<string>();
  const worstWebIdeas: WorstWebIdeaItem[] = [];
  for (const item of webIdeaPool) {
    if (worstWebIdeas.length >= 25) break;
    const key = item.title.toLowerCase();
    if (seenWebTitles.has(key)) continue;
    seenWebTitles.add(key);
    worstWebIdeas.push({ ...item, rank: worstWebIdeas.length + 1 });
  }

  // Assemble Top 25 Low-Search / Cold Keywords (Google Autocomplete long-tail + zero-answer Ask HN)
  const kwPool: Omit<LowSearchKeywordItem, "rank">[] = [];
  for (let i = 0; i < suggestResults.length; i++) {
    const res = suggestResults[i];
    if (!res) continue;
    const payload = await res.json().catch(() => null);
    kwPool.push(...parseGoogleSuggestKeywords(payload, suggestQueries[i].label, isoUpper));
  }
  if (hnColdAskRes) {
    const json = (await hnColdAskRes.json().catch(() => null)) as {
      hits?: Array<{ objectID?: string; title?: string }>;
    } | null;
    for (const h of json?.hits ?? []) {
      const clean = (h.title || "").replace(/^Ask HN:\s*/i, "").trim();
      if (clean.length < 10) continue;
      const wordCount = clean.split(/\s+/).filter(Boolean).length;
      kwPool.push({
        id: `kw_ask_${h.objectID ?? kwPool.length + 1}`,
        keyword: clean.slice(0, 95),
        wordCount,
        tailTier: "Zero-Traction Query",
        reason: "Ask HN query with 0 comments & ≤2 pts — cold/unanswered niche",
        searchUrl: h.objectID
          ? `https://news.ycombinator.com/item?id=${encodeURIComponent(h.objectID)}`
          : `https://www.google.com/search?q=${encodeURIComponent(clean)}`,
        source: "Hacker News (Ask HN)",
      });
    }
  }
  const seenKw = new Set<string>();
  const lowSearchKeywords: LowSearchKeywordItem[] = [];
  for (const kw of kwPool) {
    if (lowSearchKeywords.length >= 25) break;
    const key = kw.keyword.toLowerCase();
    if (seenKw.has(key)) continue;
    seenKw.add(key);
    lowSearchKeywords.push({ ...kw, rank: lowSearchKeywords.length + 1 });
  }

  return {
    country: {
      code: market.code,
      iso2: market.iso2,
      name: market.name,
      region: market.region,
      tier: market.tier,
      currency: market.currency,
    },
    fetchedAt: new Date().toISOString(),
    sourceStatus: {
      worstReviews: worstReviews.length > 0 ? "ok" : "empty",
      worstApps: worstApps.length > 0 ? "ok" : "empty",
      worstWebIdeas: worstWebIdeas.length > 0 ? "ok" : "empty",
      lowSearchKeywords: lowSearchKeywords.length > 0 ? "ok" : "empty",
    },
    worstReviews,
    worstApps,
    worstWebIdeas,
    lowSearchKeywords,
  };
}
