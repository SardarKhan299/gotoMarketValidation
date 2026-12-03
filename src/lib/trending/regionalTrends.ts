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
  kind: "app" | "game";
  source: "Apple App Store";
}

export interface TrendingWebsiteItem {
  id: string;
  title: string;
  subtitle: string;
  url: string;
  discussionUrl: string | null;
  metricLabel: string;
  source: "Hacker News (Show HN)" | "GitHub Rising";
  publishedAt: string | null;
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
  };
  topics: TrendingTopicItem[];
  apps: TrendingAppItem[];
  games: TrendingAppItem[];
  websites: TrendingWebsiteItem[];
}

const REQUEST_HEADERS = {
  "User-Agent": "Mozilla/5.0 (compatible; GTMValidationEngine/2.0; Regional Trends)",
  Accept: "application/json, application/xml, text/xml, */*;q=0.8",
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
      id: `${kind}_${e.id?.attributes?.["im:id"] ?? i + 1}`,
      rank: out.length + 1,
      name,
      developer,
      category,
      iconUrl,
      storeUrl,
      price: e["im:price"]?.label?.trim() || "Free",
      kind,
      source: "Apple App Store",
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
  const appleAppsUrl = `https://itunes.apple.com/${encodeURIComponent(storeCc)}/rss/topfreeapplications/limit=12/json`;
  const appleGamesUrl = `https://itunes.apple.com/${encodeURIComponent(storeCc)}/rss/topfreeapplications/limit=12/genre=6014/json`;
  const hnUrl = "https://hn.algolia.com/api/v1/search?tags=show_hn&hitsPerPage=10";
  const ghUrl = `https://api.github.com/search/repositories?q=${encodeURIComponent(`created:>${twoWeeksAgo} stars:>50`)}&sort=stars&order=desc&per_page=8`;

  const [trendsRes, appsRes, gamesRes, hnRes, ghRes] = await Promise.all([
    fetchWithTimeout(trendsUrl, fetcher),
    fetchWithTimeout(appleAppsUrl, fetcher),
    fetchWithTimeout(appleGamesUrl, fetcher),
    fetchWithTimeout(hnUrl, fetcher),
    fetchWithTimeout(ghUrl, fetcher),
  ]);

  let topics: TrendingTopicItem[] = [];
  let googleTrendsStatus: FeedStatus = "failed";
  if (trendsRes) {
    const xml = await trendsRes.text().catch(() => "");
    topics = parseGoogleTrendsRss(xml, isoUpper, 12);
    googleTrendsStatus = topics.length > 0 ? "ok" : "empty";
  }

  let apps: TrendingAppItem[] = [];
  let appleAppsStatus: FeedStatus = "failed";
  if (appsRes) {
    const json = (await appsRes.json().catch(() => null)) as { feed?: { entry?: AppleRssEntry[] } } | null;
    apps = parseAppleRssEntries(json, "app", 12);
    appleAppsStatus = apps.length > 0 ? "ok" : "empty";
  }

  let games: TrendingAppItem[] = [];
  let appleGamesStatus: FeedStatus = "failed";
  if (gamesRes) {
    const json = (await gamesRes.json().catch(() => null)) as { feed?: { entry?: AppleRssEntry[] } } | null;
    games = parseAppleRssEntries(json, "game", 12);
    appleGamesStatus = games.length > 0 ? "ok" : "empty";
  }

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
    },
    topics,
    apps,
    games,
    websites: [...hnItems, ...ghItems],
  };
}
