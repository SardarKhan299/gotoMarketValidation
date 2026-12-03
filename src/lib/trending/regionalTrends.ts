import {
  ALL_CAPABILITY_MARKETS,
  MARKET_CAPABILITY_BY_CODE,
  type MarketCapability,
} from "@/lib/capabilities/markets";

export interface TrendingTopicItem {
  id: string;
  title: string;
  approxTraffic: string | null;
  publishedAt: string | null;
  newsTitle: string | null;
  newsSource: string | null;
  url: string;
  source: "Google Trends";
}

export interface TrendingAppItem {
  id: string;
  rank: number;
  name: string;
  developer: string;
  category: string;
  iconUrl: string | null;
  storeUrl: string;
  price: string;
  rating?: string | null;
  platform: "iOS" | "Android";
  kind: "app" | "game";
  source: "Apple App Store" | "Google Play" | "F-Droid";
}

export interface TrendingWebsiteItem {
  id: string;
  title: string;
  subtitle: string;
  url: string;
  discussionUrl: string | null;
  metricLabel: string;
  source: "Hacker News (Show HN)" | "GitHub Rising" | "Hacker News AI" | "GitHub AI";
  publishedAt: string | null;
}

export interface TrendingPaperItem {
  id: string;
  title: string;
  authors: string;
  venue: string;
  year: number | null;
  citedByCount: number | null;
  url: string;
  scholarUrl: string;
  source: "OpenAlex" | "arXiv";
}

export type FeedStatus = "ok" | "empty" | "failed";

export interface RegionalTrendsResponse {
  country: {
    code: string;
    iso2: string;
    name: string;
    region: string;
    tier: number;
    currency: string;
  };
  detectedFromHeader: boolean;
  fetchedAt: string;
  sourceStatus: {
    googleTrends: FeedStatus;
    appleApps: FeedStatus;
    appleGames: FeedStatus;
    hackerNews: FeedStatus;
    githubRising: FeedStatus;
    aiNews: FeedStatus;
    academicPapers: FeedStatus;
  };
  topics: TrendingTopicItem[];
  apps: TrendingAppItem[];
  games: TrendingAppItem[];
  websites: TrendingWebsiteItem[];
  aiNews: TrendingWebsiteItem[];
  papers: TrendingPaperItem[];
}

const REQUEST_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  Accept: "application/json, application/xml, text/xml, text/html;q=0.9, */*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9",
};

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function resolveCountryFromIsoOrCode(
  raw: string | null | undefined
): MarketCapability | null {
  if (!raw) return null;
  const upper = raw.trim().toUpperCase();
  if (MARKET_CAPABILITY_BY_CODE[upper]) {
    return MARKET_CAPABILITY_BY_CODE[upper];
  }
  const byIso = ALL_CAPABILITY_MARKETS.find((m) => m.iso2.toUpperCase() === upper);
  return byIso ?? null;
}

export function parseGoogleTrendsRss(xml: string, geoIso2: string, limit = 12): TrendingTopicItem[] {
  const blocks = xml.match(/<item>[\s\S]*?<\/item>/g) ?? [];
  const items: TrendingTopicItem[] = [];
  const seen = new Set<string>();

  for (const block of blocks) {
    if (items.length >= limit) break;
    const titleRaw = block.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "";
    const title = decodeXmlEntities(titleRaw);
    if (!title || seen.has(title.toLowerCase())) continue;
    seen.add(title.toLowerCase());

    const trafficRaw = block.match(/<ht:approx_traffic>([\s\S]*?)<\/ht:approx_traffic>/)?.[1] ?? "";
    const pubRaw = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] ?? "";
    const newsTitleRaw = block.match(/<ht:news_item_title>([\s\S]*?)<\/ht:news_item_title>/)?.[1] ?? "";
    const newsUrlRaw = block.match(/<ht:news_item_url>([\s\S]*?)<\/ht:news_item_url>/)?.[1] ?? "";
    const newsSourceRaw = block.match(/<ht:news_item_source>([\s\S]*?)<\/ht:news_item_source>/)?.[1] ?? "";

    const parsedNewsUrl = decodeXmlEntities(newsUrlRaw);
    const url = /^https?:\/\//i.test(parsedNewsUrl)
      ? parsedNewsUrl
      : `https://trends.google.com/trends/explore?geo=${encodeURIComponent(geoIso2.toUpperCase())}&q=${encodeURIComponent(title)}`;

    const dateMs = Date.parse(pubRaw);
    items.push({
      id: `trend_${geoIso2.toLowerCase()}_${items.length + 1}`,
      title,
      approxTraffic: decodeXmlEntities(trafficRaw) || null,
      publishedAt: Number.isNaN(dateMs) ? null : new Date(dateMs).toISOString(),
      newsTitle: decodeXmlEntities(newsTitleRaw) || null,
      newsSource: decodeXmlEntities(newsSourceRaw) || null,
      url,
      source: "Google Trends",
    });
  }
  return items;
}

interface AppleRssEntry {
  id?: { label?: string; attributes?: { "im:id"?: string } };
  "im:name"?: { label?: string };
  "im:artist"?: { label?: string };
  "im:image"?: Array<{ label?: string }>;
  "im:price"?: { label?: string };
  category?: { attributes?: { label?: string } };
  link?: { attributes?: { href?: string } } | Array<{ attributes?: { href?: string } }>;
}

export function parseAppleRssEntries(
  json: { feed?: { entry?: AppleRssEntry[] } } | null | undefined,
  kind: "app" | "game",
  limit = 12
): TrendingAppItem[] {
  const entries = Array.isArray(json?.feed?.entry) ? json!.feed!.entry! : [];
  const out: TrendingAppItem[] = [];

  for (let i = 0; i < entries.length && out.length < limit; i++) {
    const e = entries[i];
    const name = e["im:name"]?.label?.trim();
    if (!name) continue;
    const developer = e["im:artist"]?.label?.trim() || "Unknown developer";
    const category = e.category?.attributes?.label?.trim() || (kind === "game" ? "Games" : "Apps");
    const imgs = Array.isArray(e["im:image"]) ? e["im:image"] : [];
    const iconRaw = imgs[imgs.length - 1]?.label ?? imgs[0]?.label ?? null;
    const iconUrl = iconRaw && /^https:\/\//i.test(iconRaw) ? iconRaw : null;
    const linkCandidate = Array.isArray(e.link)
      ? e.link[0]?.attributes?.href
      : e.link?.attributes?.href;
    const rawUrl = linkCandidate || e.id?.label || "";
    const storeUrl = /^https:\/\//i.test(rawUrl) ? rawUrl : "https://apps.apple.com/";

    out.push({
      id: `ios_${kind}_${e.id?.attributes?.["im:id"] ?? i + 1}`,
      rank: out.length + 1,
      name,
      developer,
      category,
      iconUrl,
      storeUrl,
      price: e["im:price"]?.label?.trim() || "Free",
      platform: "iOS",
      kind,
      source: "Apple App Store",
    });
  }
  return out;
}

export function parseAppleMarketingToolsApps(
  json: {
    feed?: {
      results?: Array<{
        id?: string;
        name?: string;
        artistName?: string;
        artworkUrl100?: string;
        url?: string;
        genres?: Array<{ name?: string }>;
      }>;
    };
  } | null | undefined,
  kind: "app" | "game",
  limit = 10
): TrendingAppItem[] {
  const results = Array.isArray(json?.feed?.results) ? json!.feed!.results! : [];
  const out: TrendingAppItem[] = [];
  for (let i = 0; i < results.length && out.length < limit; i++) {
    const r = results[i];
    const name = r.name?.trim();
    if (!name) continue;
    const storeUrl = r.url && /^https:\/\//i.test(r.url) ? r.url : "https://apps.apple.com/";
    const iconUrl =
      r.artworkUrl100 && /^https:\/\//i.test(r.artworkUrl100) ? r.artworkUrl100 : null;
    const category =
      r.genres?.[0]?.name?.trim() || (kind === "game" ? "Games" : "Top Free App");
    out.push({
      id: `ios_mt_${kind}_${r.id ?? i + 1}`,
      rank: out.length + 1,
      name,
      developer: r.artistName?.trim() || "Apple App Store",
      category,
      iconUrl,
      storeUrl,
      price: "Free",
      platform: "iOS",
      kind,
      source: "Apple App Store",
    });
  }
  return out;
}

export function parseAppleChartsHtml(
  html: string,
  kind: "app" | "game",
  limit = 10
): TrendingAppItem[] {
  const match = html.match(/<script[^>]*id="serialized-server-data"[^>]*>([\s\S]*?)<\/script>/);
  if (!match?.[1]) return [];
  try {
    const parsed = JSON.parse(match[1]) as {
      data?: Array<{
        data?: {
          segments?: Array<{
            chart?: string;
            shelves?: Array<{
              items?: Array<{
                title?: string;
                adamId?: string;
                subtitle?: string;
                developerName?: string;
                rating?: number;
                icon?: { template?: string };
                clickAction?: { pageUrl?: string };
              }>;
            }>;
          }>;
        };
      }>;
    };
    const segments = parsed?.data?.[0]?.data?.segments ?? [];
    const topFree = segments.find((s) => s.chart === "top-free") ?? segments[0];
    const items = topFree?.shelves?.[0]?.items ?? [];
    const out: TrendingAppItem[] = [];
    for (let i = 0; i < items.length && out.length < limit; i++) {
      const item = items[i];
      const name = item.title?.trim();
      if (!name) continue;
      const rawTemplate = item.icon?.template;
      const iconUrl =
        rawTemplate && /^https:\/\//i.test(rawTemplate)
          ? rawTemplate
              .replace("{w}", "128")
              .replace("{h}", "128")
              .replace("{c}", "bb")
              .replace("{f}", "jpg")
          : null;
      const storeUrl =
        item.clickAction?.pageUrl && /^https:\/\//i.test(item.clickAction.pageUrl)
          ? item.clickAction.pageUrl
          : item.adamId
            ? `https://apps.apple.com/app/id${encodeURIComponent(item.adamId)}`
            : "https://apps.apple.com/";
      out.push({
        id: `ios_chart_${kind}_${item.adamId ?? i + 1}`,
        rank: out.length + 1,
        name,
        developer: item.developerName?.trim() || "Apple App Store",
        category: item.subtitle?.trim() || (kind === "game" ? "Top Free Game" : "Top Free App"),
        iconUrl,
        storeUrl,
        price: "Free",
        rating: typeof item.rating === "number" && item.rating > 0 ? `${item.rating.toFixed(1)}★` : null,
        platform: "iOS",
        kind,
        source: "Apple App Store",
      });
    }
    return out;
  } catch {
    return [];
  }
}

export function parseGooglePlayStoreHtml(
  html: string,
  kind: "app" | "game",
  limit = 10
): TrendingAppItem[] {
  const out: TrendingAppItem[] = [];
  const seenIds = new Set<string>();
  const linkRegex = /href="\/store\/apps\/details\?id=([a-zA-Z0-9._]+)"[^>]*>([\s\S]{0,1600}?)<\/a>/g;

  for (const match of html.matchAll(linkRegex)) {
    if (out.length >= limit) break;
    const pkgId = match[1];
    if (!pkgId || seenIds.has(pkgId)) continue;
    const snippet = match[2] ?? "";

    const titleMatch =
      snippet.match(/<div[^>]*title="([^"]{2,90})"/) ||
      snippet.match(/<div[^>]*class="[^"]*Epkrse[^"]*"[^>]*>([^<]{2,90})<\/div>/) ||
      snippet.match(/<span[^>]*class="[^"]*DdYX5[^"]*"[^>]*>([^<]{2,90})<\/span>/) ||
      snippet.match(/alt="Icon image ([^"]{2,90})"/);
    const name = titleMatch ? decodeXmlEntities(titleMatch[1]) : "";
    if (!name || name.length < 2) continue;

    seenIds.add(pkgId);
    const iconMatch = snippet.match(/<img[^>]+src="(https:\/\/play-lh\.googleusercontent\.com\/[^"]+)"/);
    const ratingMatch = snippet.match(/aria-label="Rated ([0-9.]+) stars/i);
    const devMatch = snippet.match(/<span[^>]*class="[^"]*wMUdtb[^"]*"[^>]*>([^<]{2,60})<\/span>/);

    out.push({
      id: `android_${kind}_${pkgId}`,
      rank: out.length + 1,
      name,
      developer: devMatch ? decodeXmlEntities(devMatch[1]) : "Google Play",
      category: kind === "game" ? "Top Game" : "Top App",
      iconUrl: iconMatch ? iconMatch[1] : null,
      storeUrl: `https://play.google.com/store/apps/details?id=${encodeURIComponent(pkgId)}`,
      price: "Free",
      rating: ratingMatch ? `${ratingMatch[1]}★` : null,
      platform: "Android",
      kind,
      source: "Google Play",
    });
  }
  return out;
}

export function parseFdroidFallbackApps(
  json: {
    apps?: Array<{ name?: string; summary?: string; icon?: string; url?: string }>;
  } | null | undefined,
  kind: "app" | "game",
  limit = 6
): TrendingAppItem[] {
  const apps = Array.isArray(json?.apps) ? json!.apps! : [];
  const out: TrendingAppItem[] = [];
  for (let i = 0; i < apps.length && out.length < limit; i++) {
    const a = apps[i];
    const name = a.name?.trim();
    if (!name) continue;
    out.push({
      id: `fdroid_${kind}_${i + 1}`,
      rank: out.length + 1,
      name,
      developer: (a.summary || "F-Droid Open Source").slice(0, 60),
      category: kind === "game" ? "Android Game" : "Android App",
      iconUrl: a.icon && /^https:\/\//i.test(a.icon) ? a.icon : null,
      storeUrl: a.url && /^https?:\/\//i.test(a.url) ? a.url : "https://f-droid.org/",
      price: "Free",
      platform: "Android",
      kind,
      source: "F-Droid",
    });
  }
  return out;
}

export function parseHackerNewsShowHn(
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
  limit = 10
): TrendingWebsiteItem[] {
  const hits = Array.isArray(json?.hits) ? json!.hits! : [];
  const out: TrendingWebsiteItem[] = [];
  for (const h of hits) {
    if (out.length >= limit) break;
    const rawTitle = h.title?.trim();
    if (!rawTitle) continue;
    const cleanTitle = rawTitle.replace(/^Show HN:\s*/i, "").trim();
    const hnUrl = h.objectID
      ? `https://news.ycombinator.com/item?id=${encodeURIComponent(h.objectID)}`
      : null;
    const url = h.url && /^https?:\/\//i.test(h.url) ? h.url : hnUrl || "https://news.ycombinator.com/";
    let host = "news.ycombinator.com";
    try {
      host = new URL(url).hostname.replace(/^www\./, "");
    } catch {}
    out.push({
      id: `hn_${h.objectID ?? out.length + 1}`,
      title: cleanTitle,
      subtitle: `${host} · ${h.num_comments ?? 0} comments`,
      url,
      discussionUrl: hnUrl,
      metricLabel: `${h.points ?? 0} pts`,
      source: "Hacker News (Show HN)",
      publishedAt: h.created_at ?? null,
    });
  }
  return out;
}

export function parseGitHubRisingRepos(
  json: {
    items?: Array<{
      id?: number;
      full_name?: string;
      description?: string | null;
      html_url?: string;
      stargazers_count?: number;
      language?: string | null;
      created_at?: string;
    }>;
  } | null | undefined,
  limit = 8
): TrendingWebsiteItem[] {
  const items = Array.isArray(json?.items) ? json!.items! : [];
  const out: TrendingWebsiteItem[] = [];
  for (const r of items) {
    if (out.length >= limit) break;
    if (!r.full_name || !r.html_url) continue;
    out.push({
      id: `gh_${r.id ?? out.length + 1}`,
      title: r.full_name,
      subtitle: (r.description || r.language || "Rising open-source project").slice(0, 140),
      url: r.html_url,
      discussionUrl: null,
      metricLabel: `★ ${(r.stargazers_count ?? 0).toLocaleString("en-US")}`,
      source: "GitHub Rising",
      publishedAt: r.created_at ?? null,
    });
  }
  return out;
}

export function parseOpenAlexWorks(
  json: {
    results?: Array<{
      id?: string;
      display_name?: string;
      publication_year?: number;
      cited_by_count?: number;
      doi?: string | null;
      primary_location?: {
        landing_page_url?: string | null;
        source?: { display_name?: string | null } | null;
      } | null;
      authorships?: Array<{ author?: { display_name?: string } }>;
    }>;
  } | null | undefined,
  limit = 8
): TrendingPaperItem[] {
  const results = Array.isArray(json?.results) ? json!.results! : [];
  const out: TrendingPaperItem[] = [];
  for (const w of results) {
    if (out.length >= limit) break;
    const title = w.display_name?.trim();
    if (!title) continue;
    const authorNames = (w.authorships ?? [])
      .map((a) => a.author?.display_name?.trim())
      .filter((n): n is string => Boolean(n))
      .slice(0, 3);
    const authors =
      authorNames.length > 0
        ? authorNames.join(", ") + ((w.authorships?.length ?? 0) > 3 ? " et al." : "")
        : "Academic Research";
    const landing = w.primary_location?.landing_page_url;
    const url =
      (landing && /^https?:\/\//i.test(landing) ? landing : null) ||
      (w.doi && /^https?:\/\//i.test(w.doi) ? w.doi : null) ||
      (w.id && /^https?:\/\//i.test(w.id) ? w.id : "https://openalex.org/");

    out.push({
      id: `oa_${out.length + 1}_${(w.id ?? "").slice(-8)}`,
      title,
      authors,
      venue: w.primary_location?.source?.display_name?.trim() || "OpenAlex Peer-Reviewed",
      year: typeof w.publication_year === "number" ? w.publication_year : null,
      citedByCount: typeof w.cited_by_count === "number" ? w.cited_by_count : null,
      url,
      scholarUrl: `https://scholar.google.com/scholar?q=${encodeURIComponent(title)}`,
      source: "OpenAlex",
    });
  }
  return out;
}

export function parseArxivAtom(xml: string, limit = 6): TrendingPaperItem[] {
  const entries = xml.match(/<entry>[\s\S]*?<\/entry>/g) ?? [];
  const out: TrendingPaperItem[] = [];
  for (const entry of entries) {
    if (out.length >= limit) break;
    const titleRaw = entry.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "";
    const title = decodeXmlEntities(titleRaw);
    if (!title) continue;
    const idRaw = entry.match(/<id>([\s\S]*?)<\/id>/)?.[1]?.trim() ?? "";
    const url = /^https?:\/\//i.test(idRaw) ? idRaw : "https://arxiv.org/";
    const pubRaw = entry.match(/<published>([\s\S]*?)<\/published>/)?.[1] ?? "";
    const yearMatch = pubRaw.match(/^(\d{4})/);
    const authorMatches = Array.from(entry.matchAll(/<author>\s*<name>([\s\S]*?)<\/name>/g))
      .map((m) => decodeXmlEntities(m[1]))
      .filter(Boolean)
      .slice(0, 3);
    out.push({
      id: `arxiv_${out.length + 1}`,
      title,
      authors: authorMatches.length > 0 ? authorMatches.join(", ") : "arXiv Preprint",
      venue: "arXiv (CS / AI)",
      year: yearMatch ? Number(yearMatch[1]) : null,
      citedByCount: null,
      url,
      scholarUrl: `https://scholar.google.com/scholar?q=${encodeURIComponent(title)}`,
      source: "arXiv",
    });
  }
  return out;
}

async function fetchWithTimeout(
  url: string,
  fetchImpl: typeof fetch,
  timeoutMs = 5500
): Promise<Response | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      signal: controller.signal,
      headers: REQUEST_HEADERS,
    });
    return res.ok ? res : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchRegionalTrends(options: {
  market: MarketCapability;
  detectedFromHeader: boolean;
  fetchImpl?: typeof fetch;
}): Promise<RegionalTrendsResponse> {
  const fetcher = options.fetchImpl ?? fetch;
  const { market } = options;
  const isoUpper = market.iso2.toUpperCase();
  const storeCc = market.appStoreCountryCode.toLowerCase();
  const twoWeeksAgo = new Date(Date.now() - 14 * 86_400_000).toISOString().slice(0, 10);

  const trendsUrl = `https://trends.google.com/trending/rss?geo=${encodeURIComponent(isoUpper)}`;
  // iOS: Official Apple Marketing Tools CDN + Apple App Store Top Charts (genre 6014 = Games, 36 = Apps)
  const appleMtAppsUrl = `https://rss.marketingtools.apple.com/api/v2/${encodeURIComponent(storeCc)}/apps/top-free/10/apps.json`;
  const appleChartsGamesUrl = `https://apps.apple.com/${encodeURIComponent(storeCc)}/iphone/charts/6014`;
  // Android: Live Google Play Store top apps & top games (with F-Droid fallback)
  const playAppsUrl = `https://play.google.com/store/apps?gl=${encodeURIComponent(isoUpper)}&hl=en`;
  const playGamesUrl = `https://play.google.com/store/games?gl=${encodeURIComponent(isoUpper)}&hl=en`;
  const hnUrl = "https://hn.algolia.com/api/v1/search?tags=show_hn&hitsPerPage=10";
  const ghUrl = `https://api.github.com/search/repositories?q=${encodeURIComponent(`created:>${twoWeeksAgo} stars:>50`)}&sort=stars&order=desc&per_page=8`;
  const hnAiUrl =
    "https://hn.algolia.com/api/v1/search_by_date?query=AI+LLM+agent&tags=story&numericFilters=points>25&hitsPerPage=10";
  const ghAiUrl = `https://api.github.com/search/repositories?q=${encodeURIComponent(`topic:ai created:>${twoWeeksAgo}`)}&sort=stars&order=desc&per_page=6`;
  const openAlexUrl =
    "https://api.openalex.org/works?filter=publication_year:2025-2026&sort=cited_by_count:desc&per-page=8&select=id,display_name,publication_year,cited_by_count,doi,primary_location,authorships";
  const arxivUrl =
    "https://export.arxiv.org/api/query?search_query=cat:cs.AI+OR+cat:cs.SE&sortBy=submittedDate&sortOrder=descending&max_results=6";

  const [
    trendsRes,
    appleAppsRes,
    appleGamesRes,
    playAppsRes,
    playGamesRes,
    hnRes,
    ghRes,
    hnAiRes,
    ghAiRes,
    openAlexRes,
    arxivRes,
  ] = await Promise.all([
    fetchWithTimeout(trendsUrl, fetcher),
    fetchWithTimeout(appleMtAppsUrl, fetcher, 6500),
    fetchWithTimeout(appleChartsGamesUrl, fetcher, 6500),
    fetchWithTimeout(playAppsUrl, fetcher, 6500),
    fetchWithTimeout(playGamesUrl, fetcher, 6500),
    fetchWithTimeout(hnUrl, fetcher),
    fetchWithTimeout(ghUrl, fetcher),
    fetchWithTimeout(hnAiUrl, fetcher),
    fetchWithTimeout(ghAiUrl, fetcher),
    fetchWithTimeout(openAlexUrl, fetcher),
    fetchWithTimeout(arxivUrl, fetcher),
  ]);

  let topics: TrendingTopicItem[] = [];
  let googleTrendsStatus: FeedStatus = "failed";
  if (trendsRes) {
    const xml = await trendsRes.text().catch(() => "");
    topics = parseGoogleTrendsRss(xml, isoUpper, 12);
    googleTrendsStatus = topics.length > 0 ? "ok" : "empty";
  }

  let iosApps: TrendingAppItem[] = [];
  if (appleAppsRes) {
    const json = await appleAppsRes.json().catch(() => null);
    iosApps = parseAppleMarketingToolsApps(
      json as Parameters<typeof parseAppleMarketingToolsApps>[0],
      "app",
      10
    );
  }
  // Fallback to Apple App Store Top Charts HTML (regional then global US)
  if (iosApps.length === 0) {
    const fallbackUrl = `https://apps.apple.com/${encodeURIComponent(storeCc)}/iphone/charts/36`;
    const fallbackRes = await fetchWithTimeout(fallbackUrl, fetcher, 6500);
    if (fallbackRes) {
      const html = await fallbackRes.text().catch(() => "");
      iosApps = parseAppleChartsHtml(html, "app", 10);
    }
  }
  if (iosApps.length === 0 && storeCc !== "us") {
    const globalAppleApps = await fetchWithTimeout(
      "https://apps.apple.com/us/iphone/charts/36",
      fetcher,
      6500
    );
    if (globalAppleApps) {
      const html = await globalAppleApps.text().catch(() => "");
      iosApps = parseAppleChartsHtml(html, "app", 10);
    }
  }

  let iosGames: TrendingAppItem[] = [];
  if (appleGamesRes) {
    const html = await appleGamesRes.text().catch(() => "");
    iosGames = parseAppleChartsHtml(html, "game", 10);
  }
  if (iosGames.length === 0 && storeCc !== "us") {
    const globalAppleGames = await fetchWithTimeout(
      "https://apps.apple.com/us/iphone/charts/6014",
      fetcher,
      6500
    );
    if (globalAppleGames) {
      const html = await globalAppleGames.text().catch(() => "");
      iosGames = parseAppleChartsHtml(html, "game", 10);
    }
  }

  let androidApps: TrendingAppItem[] = [];
  if (playAppsRes) {
    const html = await playAppsRes.text().catch(() => "");
    androidApps = parseGooglePlayStoreHtml(html, "app", 10);
  }
  if (androidApps.length === 0) {
    const fdroidRes = await fetchWithTimeout(
      "https://search.f-droid.org/api/search_apps?q=productivity",
      fetcher
    );
    if (fdroidRes) {
      const json = await fdroidRes.json().catch(() => null);
      androidApps = parseFdroidFallbackApps(
        json as Parameters<typeof parseFdroidFallbackApps>[0],
        "app",
        8
      );
    }
  }

  let androidGames: TrendingAppItem[] = [];
  if (playGamesRes) {
    const html = await playGamesRes.text().catch(() => "");
    androidGames = parseGooglePlayStoreHtml(html, "game", 10);
  }
  if (androidGames.length === 0) {
    const fdroidGamesRes = await fetchWithTimeout(
      "https://search.f-droid.org/api/search_apps?q=game",
      fetcher
    );
    if (fdroidGamesRes) {
      const json = await fdroidGamesRes.json().catch(() => null);
      androidGames = parseFdroidFallbackApps(
        json as Parameters<typeof parseFdroidFallbackApps>[0],
        "game",
        8
      );
    }
  }

  // Interleave iOS & Android cleanly so both platforms appear prominently at the top
  const interleave = (a: TrendingAppItem[], b: TrendingAppItem[]): TrendingAppItem[] => {
    const merged: TrendingAppItem[] = [];
    const maxLen = Math.max(a.length, b.length);
    for (let i = 0; i < maxLen; i++) {
      if (a[i]) merged.push(a[i]);
      if (b[i]) merged.push(b[i]);
    }
    return merged;
  };

  const apps = interleave(iosApps, androidApps);
  const games = interleave(iosGames, androidGames);
  const appleAppsStatus: FeedStatus = apps.length > 0 ? "ok" : "failed";
  const appleGamesStatus: FeedStatus = games.length > 0 ? "ok" : "failed";

  let hnItems: TrendingWebsiteItem[] = [];
  let hackerNewsStatus: FeedStatus = "failed";
  if (hnRes) {
    const json = await hnRes.json().catch(() => null);
    hnItems = parseHackerNewsShowHn(json as Parameters<typeof parseHackerNewsShowHn>[0], 10);
    hackerNewsStatus = hnItems.length > 0 ? "ok" : "empty";
  }

  let ghItems: TrendingWebsiteItem[] = [];
  let githubRisingStatus: FeedStatus = "failed";
  if (ghRes) {
    const json = await ghRes.json().catch(() => null);
    ghItems = parseGitHubRisingRepos(json as Parameters<typeof parseGitHubRisingRepos>[0], 8);
    githubRisingStatus = ghItems.length > 0 ? "ok" : "empty";
  }

  const aiNews: TrendingWebsiteItem[] = [];
  if (hnAiRes) {
    const json = await hnAiRes.json().catch(() => null);
    const parsedAiHn = parseHackerNewsShowHn(
      json as Parameters<typeof parseHackerNewsShowHn>[0],
      10
    ).map((item) => ({ ...item, source: "Hacker News AI" as const }));
    aiNews.push(...parsedAiHn);
  }
  if (ghAiRes) {
    const json = await ghAiRes.json().catch(() => null);
    const parsedAiGh = parseGitHubRisingRepos(
      json as Parameters<typeof parseGitHubRisingRepos>[0],
      6
    ).map((item) => ({ ...item, source: "GitHub AI" as const }));
    aiNews.push(...parsedAiGh);
  }
  const aiNewsStatus: FeedStatus =
    aiNews.length > 0 ? "ok" : hnAiRes || ghAiRes ? "empty" : "failed";

  const papers: TrendingPaperItem[] = [];
  if (openAlexRes) {
    const json = await openAlexRes.json().catch(() => null);
    papers.push(...parseOpenAlexWorks(json as Parameters<typeof parseOpenAlexWorks>[0], 8));
  }
  if (arxivRes) {
    const xml = await arxivRes.text().catch(() => "");
    papers.push(...parseArxivAtom(xml, 6));
  }
  const academicPapersStatus: FeedStatus =
    papers.length > 0 ? "ok" : openAlexRes || arxivRes ? "empty" : "failed";

  return {
    country: {
      code: market.code,
      iso2: market.iso2,
      name: market.name,
      region: market.region,
      tier: market.tier,
      currency: market.currency,
    },
    detectedFromHeader: options.detectedFromHeader,
    fetchedAt: new Date().toISOString(),
    sourceStatus: {
      googleTrends: googleTrendsStatus,
      appleApps: appleAppsStatus,
      appleGames: appleGamesStatus,
      hackerNews: hackerNewsStatus,
      githubRising: githubRisingStatus,
      aiNews: aiNewsStatus,
      academicPapers: academicPapersStatus,
    },
    topics,
    apps,
    games,
    websites: [...hnItems, ...ghItems],
    aiNews,
    papers,
  };
}
