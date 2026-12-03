import {
  resolveDynamicCountryPack,
  type CountryPackSeed,
} from "@/db/seedCountryPacks";
import { stripBracketPrefixes } from "@/lib/engine/problemCategories";
import {
  createFetchSession,
  getActiveFetchSession,
  isCloudflareWorkersRuntime,
  runWithFetchSession,
} from "@/lib/harvester/workersFetch";

export type TargetPlatform = "Web / SaaS" | "Android" | "iOS";
export type EvidenceClass = "A" | "B" | "C" | "D";

export interface RawHarvestedItem {
  evidenceCode: string;
  platform: TargetPlatform;
  evidenceClass: EvidenceClass;
  themeSlug: string;
  sourceUrl: string;
  domainHost: string;
  publishedDate: string;
  nativeExcerpt: string;
  englishTranslation: string;
  hasHardForcingEvent: boolean;
}

export interface ExecutedQueryLog {
  platform: TargetPlatform;
  evidenceClass: EvidenceClass;
  queryOrEndpoint: string;
  targetDomain: string;
  resultsCount: number;
  executedAt: string;
}

export interface LiveSourceStats {
  serperHits: number;
  redditHits: number;
  appleRssHits: number;
  playStoreHits: number;
  fdroidHits: number;
  googleNewsHits: number;
  hackerNewsHits: number;
  stackExchangeHits: number;
  githubHits: number;
  openDataHits: number;
  classCounts: Record<"A" | "B" | "C" | "D", number>;
  totalLiveFetched: number;
  queriesExecuted: number;
  serperEnabled: boolean;
}

export interface HarvestResult {
  countryPack: CountryPackSeed;
  items: RawHarvestedItem[];
  queryLogs: ExecutedQueryLog[];
  liveSourceStats: LiveSourceStats;
  fetchDiagnostics?: string;
}

const REQUEST_HEADERS = {
  "User-Agent": "Mozilla/5.0 (compatible; GTMValidationEngine/2.0; Free Public Research)",
  Accept: "application/json, application/xml, text/xml, text/html;q=0.9, */*;q=0.8",
};

function extractHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "unknown.domain";
  }
}

export function isVerifiedPublicUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    const host = parsed.hostname.toLowerCase();
    if (!host || !host.includes(".")) return false;
    if (
      host === "localhost" ||
      host.startsWith("127.") ||
      host.endsWith(".local") ||
      host === "example.com" ||
      host === "example.org" ||
      host.includes("placeholder")
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function isNoisyOffTopicThread(text: string, subreddit?: string): boolean {
  const sub = (subreddit ?? "").toLowerCase();
  if (/(galactictycoons|pokemon|minecraft|leagueoflegends|valorant|fortnite)/i.test(sub)) {
    return true;
  }
  return /\b(lineageos|custom rom|twrp|bootloader|magisk|stock rom|rooting|flashable|display stopped working.*crack|streaks.*cracks)\b/i.test(
    text
  );
}

function isUsableApiKey(val: string | undefined): val is string {
  if (!val) return false;
  const trimmed = val.trim();
  return (
    trimmed.length > 12 &&
    !trimmed.startsWith("your_") &&
    !trimmed.includes("your_serper") &&
    !trimmed.includes("your_gemini") &&
    !trimmed.includes("placeholder") &&
    !trimmed.includes("demo")
  );
}

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "have", "your", "are",
  "was", "were", "not", "but", "what", "when", "where", "how", "why", "into",
  "about", "after", "before", "their", "they", "them", "will", "would", "could",
  "should", "there", "here", "over", "under", "more", "most", "some", "any",
  "all", "can", "just", "like", "than", "then", "also", "very", "much", "make",
  "using", "used", "app", "apps", "software", "tool", "tools", "problem",
  "issue", "issues", "complaint", "complaints", "http", "https", "www", "com",
  "class", "nbsp", "news", "google", "world", "bank", "government", "macro",
  "stat", "stats", "regulatory", "reference", "indicator", "storefront", "android",
  "reddit", "github", "wikipedia", "review", "reviews", "article", "articles",
  "appfigures", "sensortower", "appfollow", "similarweb", "macrumors", "xdaforums",
  "stackexchange", "stackoverflow", "indiehackers", "trustpilot", "capterra",
  "alternativeto", "producthunt", "googleblog", "developer", "developers",
  "apple", "play", "store", "iphone", "ios",
]);

function detectForcingEvent(text: string): boolean {
  const clean = stripBracketPrefixes(text);
  return /\b(tax|vat|gst|hst|bas|ird|irs|hmrc|cra|ato|belastingdienst|skatteverket|altinn|iras|fta|gdpr|dsgvo|rgpd|hipaa|pipeda|pdpa|dpdp|ndsg|ir35|wet\s*dba|e-?rechnung|verifactu|aeat|fatturazione|sdi|atcud|saf-?t|ksef|jpk_?vat|rksv|peppol|zatca|fatoora|cfdi|sat|lgpd|popia|sars|invoice|invoicing|audit|fine|fines|penalty|penalties|mandatory|deadline|statutory|enforcement|boete|strafe|obligatoire|2025|2026|2027)\b|(インボイス制度|電子帳簿保存法|確定申告|消費税|罰則|義務化|法改正|軽減税率|税務調査|전자세금계산서|홈택스|개인정보보호법|부가세)/i.test(
    clean
  );
}

/**
 * Dynamically groups live fetched evidence by real content & problem category
 * across all countries using unified parameter naming (`{cc}-{topic-slug}`).
 * Exported for deterministic unit verification.
 */
export function deriveDynamicThemeSlug(
  text: string,
  countryCode: string,
  customTopic?: string
): string {
  const cc = countryCode.toLowerCase();
  const cleanBody = stripBracketPrefixes(text);
  const lower = cleanBody.toLowerCase();

  if (customTopic && customTopic.trim().length > 2) {
    const topicSlug = customTopic
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 32);
    if (topicSlug) {
      if (/\b(crash|bug|sync|freeze|login|error|slow|mobile|ios|android)\b/.test(lower)) {
        return `${cc}-${topicSlug}-app-reliability`;
      }
      if (/\b(price|pricing|expensive|fee|cost|subscription|billing)\b/.test(lower)) {
        return `${cc}-${topicSlug}-pricing-friction`;
      }
      if (/\b(tax|audit|compliance|gdpr|dsgvo|regulation|filing|report)\b/.test(lower)) {
        return `${cc}-${topicSlug}-compliance-gap`;
      }
      return `${cc}-${topicSlug}-workflow`;
    }
  }

  const ruleClusters: Array<[RegExp, string]> = [
    [
      /\b(e-?invoice|e-?invoicing|e-?rechnung|factur\w*|invoicenow|peppol|qr-?rechnung|invoicing|invoice|receipts?)\b|(インボイス|電子帳簿|請求書|領収書)/i,
      "invoicing-e-billing",
    ],
    [
      /\b(tax|taxes|vat|gst|hst|bas|irs|hmrc|cra|ato|skat|moms|belastingdienst|1099|uren|self-?assess\w*|btw|steuern)\b|(確定申告|消費税|税務|納税|税金)/i,
      "tax-filing-compliance",
    ],
    [
      /\b(ir35|wet\s*dba|scheinselbst\w*|contractor|freelanc\w*|zzp|sole trader|auto-?entrepreneur)\b|(フリーランス|個人事業主)/i,
      "contractor-classification",
    ],
    [
      /\b(gdpr|dsgvo|rgpd|hipaa|pipeda|pdpa|dpdp|ndsg|privacy|data protection|abmahnung|ico|eur-lex|policy center|review guidelines)\b|(個人情報保護|プライバシー)/i,
      "privacy-regulatory-audit",
    ],
    [
      /\b(bookkeep\w*|accounting|payroll|cpf|stp|quickbooks|xero|fortnox|moneybird|spreadsheet|excel|reconciliation)\b|(会計|経理|給与|勤怠)/i,
      "bookkeeping-payroll-ops",
    ],
    [
      /\b(subscription|cancel|cancellation|auto-?renewal|refund|billing|overcharge\w*|iap|pricing tier)\b|(解約|サブスク|返金)/i,
      "subscription-billing-disputes",
    ],
    [
      /\b(solar|energy tariff|smart meter|saldering|teruglever\w*|ev charger|utility|supply chain|shipping|freight|logistics)\b|(太陽光|電気料金|スマートメーター)/i,
      "energy-tariff-optimization",
    ],
    [
      /\b(crash|crashing|freeze|frozen|login fail\w*|bankid|mitid|digid|sync error|1-?star|2-?star|broken app|update failed)\b|(1★|2★|不具合|クラッシュ|ログイン|エラー)/i,
      "mobile-app-auth-reliability",
    ],
    [
      /\b(ombudsman|watchdog|consumer complaint|consumer protection|trustpilot|scam|fraud)\b/i,
      "consumer-disputes-watchdogs",
    ],
  ];

  for (const [pattern, slugSuffix] of ruleClusters) {
    if (pattern.test(lower)) {
      return `${cc}-${slugSuffix}`;
    }
  }

  const words = lower
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w) && w !== cc);

  const uniqueWords = Array.from(new Set(words)).slice(0, 3);
  if (uniqueWords.length >= 2) {
    return `${cc}-${uniqueWords.join("-")}`;
  }

  return `${cc}-saas-workflow-automation`;
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 5500): Promise<T | null> {
  const session = getActiveFetchSession();
  if (session) {
    return session.fetchJson<T>(url, { headers: REQUEST_HEADERS }, timeoutMs);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: REQUEST_HEADERS,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchTextWithTimeout(url: string, timeoutMs = 5500): Promise<string | null> {
  const session = getActiveFetchSession();
  if (session) {
    return session.fetchText(url, { headers: REQUEST_HEADERS }, timeoutMs);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: REQUEST_HEADERS,
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function decodeHtmlOrXmlEntities(str: string): string {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/gi, " ")
    .replace(/&#160;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * 1. Free Live Apple App Store Discovery + Reviews RSS Collector (iOS, Class A).
 * Uses Apple Top Free Business (6000) & Finance (6015) RSS + iTunes Search + Customer Reviews RSS.
 */
async function fetchLiveAppleReviews(
  pack: CountryPackSeed,
  customTopic: string | undefined,
  queryLogs: ExecutedQueryLog[]
): Promise<Omit<RawHarvestedItem, "evidenceCode">[]> {
  const results: Omit<RawHarvestedItem, "evidenceCode">[] = [];
  const cc = pack.appStoreCountryCode;
  const onWorkers = isCloudflareWorkersRuntime();
  const searchTerms = customTopic?.trim()
    ? [customTopic.trim()]
    : onWorkers
      ? [pack.nativePainQueries[0]?.split(/\s+/).slice(0, 3).join(" ") || "tax accounting invoice"]
      : [
          pack.nativePainQueries[0]?.split(/\s+/).slice(0, 3).join(" ") || "tax accounting invoice",
          "finance tax invoice",
        ];

  const discoveredApps = new Map<string, { name: string; url: string }>();

  // 1A. Free Top Business, Finance & Productivity Apps in target country (no pre-loaded App IDs)
  const genreFeeds = onWorkers
    ? [`https://itunes.apple.com/${cc}/rss/topfreeapplications/limit=10/genre=6000/json`]
    : [
        `https://itunes.apple.com/${cc}/rss/topfreeapplications/limit=10/genre=6000/json`,
        `https://itunes.apple.com/${cc}/rss/topfreeapplications/limit=10/genre=6015/json`,
        `https://itunes.apple.com/${cc}/rss/topfreeapplications/limit=8/genre=6007/json`,
      ];

  await Promise.all(
    genreFeeds.map(async (feedUrl) => {
      const json = await fetchJsonWithTimeout<{
        feed?: {
          entry?: Array<{
            id?: { attributes?: { "im:id"?: string }; label?: string };
            "im:name"?: { label?: string };
          }>;
        };
      }>(feedUrl, 5000);

      const entries = Array.isArray(json?.feed?.entry) ? json.feed.entry : [];
      for (const app of entries.slice(0, 4)) {
        const id = app.id?.attributes?.["im:id"];
        const name = app["im:name"]?.label ?? "";
        const appUrl = app.id?.label ?? `https://apps.apple.com/${cc}/app/id${id}`;
        if (id) discoveredApps.set(id, { name, url: appUrl });
      }
      queryLogs.push({
        platform: "iOS",
        evidenceClass: "A",
        queryOrEndpoint: feedUrl,
        targetDomain: "itunes.apple.com/rss/topfreeapplications",
        resultsCount: entries.length,
        executedAt: new Date().toISOString(),
      });
    })
  );

  // 1B. Live iTunes Search API
  for (const term of searchTerms) {
    const searchEndpoint = `https://itunes.apple.com/search?term=${encodeURIComponent(
      term
    )}&country=${cc}&entity=software&limit=8`;

    const data = await fetchJsonWithTimeout<{
      results?: Array<{ trackId?: number; trackName?: string; trackViewUrl?: string }>;
    }>(searchEndpoint, 5000);

    const hits = data?.results ?? [];
    for (const app of hits) {
      if (app.trackId && app.trackName && app.trackViewUrl) {
        discoveredApps.set(String(app.trackId), {
          name: app.trackName,
          url: app.trackViewUrl,
        });
      }
    }

    queryLogs.push({
      platform: "iOS",
      evidenceClass: "A",
      queryOrEndpoint: searchEndpoint,
      targetDomain: "itunes.apple.com/search",
      resultsCount: hits.length,
      executedAt: new Date().toISOString(),
    });
  }

  // 1C. Live 1-3 star customer review mining on dynamically discovered country apps
  const appIds = Array.from(discoveredApps.keys()).slice(0, onWorkers ? 3 : 12);
  await Promise.all(
    appIds.map(async (appId) => {
      const endpoint = `https://itunes.apple.com/${cc}/rss/customerreviews/page=1/id=${appId}/sortBy=mostRecent/json`;
      const data = await fetchJsonWithTimeout<{
        feed?: {
          entry?: Array<{
            id?: { label?: string };
            title?: { label?: string };
            content?: { label?: string };
            "im:rating"?: { label?: string };
            updated?: { label?: string };
            link?: { attributes?: { href?: string } };
          }>;
        };
      }>(endpoint, 5000);

      let matchedCount = 0;
      const entries = Array.isArray(data?.feed?.entry) ? data.feed.entry : [];
      for (let idx = 0; idx < entries.length; idx++) {
        const entry = entries[idx];
        const rating = Number(entry?.["im:rating"]?.label ?? "5");
        if (Number.isNaN(rating) || rating > 3) continue;

        const title = entry?.title?.label?.trim() ?? "";
        const body = entry?.content?.label?.trim() ?? "";
        if (!title && !body) continue;

        const appMeta = discoveredApps.get(appId);
        const url =
          appMeta?.url && /^https:\/\/apps\.apple\.com\//i.test(appMeta.url)
            ? appMeta.url
            : `https://apps.apple.com/${cc}/app/id${appId}`;
        const excerpt = `[${rating}★ iOS Storefront ${pack.code} · ${appMeta?.name || appId}] ${title}: ${body}`.slice(0, 420);

        results.push({
          platform: "iOS",
          evidenceClass: "A",
          themeSlug: deriveDynamicThemeSlug(excerpt, pack.code, customTopic),
          sourceUrl: url,
          domainHost: "apps.apple.com",
          publishedDate: (entry?.updated?.label ?? new Date().toISOString()).slice(0, 10),
          nativeExcerpt: excerpt,
          englishTranslation: excerpt,
          hasHardForcingEvent: detectForcingEvent(excerpt),
        });
        matchedCount++;
      }

      queryLogs.push({
        platform: "iOS",
        evidenceClass: "A",
        queryOrEndpoint: endpoint,
        targetDomain: "itunes.apple.com/customerreviews",
        resultsCount: matchedCount,
        executedAt: new Date().toISOString(),
      });
    })
  );

  return results;
}

/**
 * 2. Free Live Google Play Store & F-Droid Collector (Android, Class A).
 * Searches localized Play Store (`gl` + `hl`) and F-Droid open directory directly.
 */
async function fetchLiveAndroidStores(
  pack: CountryPackSeed,
  customTopic: string | undefined,
  queryLogs: ExecutedQueryLog[]
): Promise<{
  playItems: Omit<RawHarvestedItem, "evidenceCode">[];
  fdroidItems: Omit<RawHarvestedItem, "evidenceCode">[];
}> {
  const playItems: Omit<RawHarvestedItem, "evidenceCode">[] = [];
  const fdroidItems: Omit<RawHarvestedItem, "evidenceCode">[] = [];

  const playQuery = customTopic?.trim()
    ? customTopic.trim()
    : pack.hl !== "en"
      ? pack.nativePainQueries[0]?.split(/\s+/).slice(0, 2).join(" ") || "accounting tax"
      : "tax invoice compliance";

  const playSearchUrl = `https://play.google.com/store/search?q=${encodeURIComponent(
    playQuery
  )}&c=apps&gl=${pack.gl}&hl=${pack.hl}`;
  const fdroidSearchUrl = `https://search.f-droid.org/api/search_apps?q=${encodeURIComponent(
    customTopic?.trim() || "tax expense invoice"
  )}`;

  const [playHtml, fdroidJson] = await Promise.all([
    fetchTextWithTimeout(playSearchUrl, 5500),
    fetchJsonWithTimeout<{
      apps?: Array<{ name?: string; summary?: string; url?: string }>;
    }>(fdroidSearchUrl, 5000),
  ]);

  const maxPlayDetails = isCloudflareWorkersRuntime() ? 2 : 6;
  const packageIds = playHtml
    ? Array.from(
        new Set(
          [...playHtml.matchAll(/\/store\/apps\/details\?id=([a-zA-Z0-9._]+)/g)].map(
            (m) => m[1]
          )
        )
      ).slice(0, maxPlayDetails)
    : [];

  queryLogs.push({
    platform: "Android",
    evidenceClass: "A",
    queryOrEndpoint: playSearchUrl,
    targetDomain: "play.google.com",
    resultsCount: packageIds.length,
    executedAt: new Date().toISOString(),
  });

  await Promise.all(
    packageIds.map(async (pkgId) => {
      const detailUrl = `https://play.google.com/store/apps/details?id=${pkgId}&gl=${pack.gl}&hl=${pack.hl}`;
      const detHtml = await fetchTextWithTimeout(detailUrl, 5000);
      if (!detHtml) return;

      const rawTitle = detHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? pkgId;
      const ogDesc =
        detHtml.match(/property="og:description"\s+content="([^"]+)"/i)?.[1] ??
        detHtml.match(/content="([^"]+)"\s+property="og:description"/i)?.[1] ??
        "";
      const cleanTitle = decodeHtmlOrXmlEntities(rawTitle).replace(/\s*[-–]\s*Google Play.*$/i, "");
      const cleanDesc = decodeHtmlOrXmlEntities(ogDesc);
      const excerpt = `[Android Play Store ${pack.code}] ${cleanTitle} (${pkgId})${
        cleanDesc ? ` — ${cleanDesc}` : ""
      }`.slice(0, 420);

      playItems.push({
        platform: "Android",
        evidenceClass: "A",
        themeSlug: deriveDynamicThemeSlug(excerpt, pack.code, customTopic),
        sourceUrl: detailUrl,
        domainHost: "play.google.com",
        publishedDate: new Date().toISOString().slice(0, 10),
        nativeExcerpt: excerpt,
        englishTranslation: excerpt,
        hasHardForcingEvent: detectForcingEvent(excerpt),
      });
    })
  );

  let fdCount = 0;
  for (const app of (fdroidJson?.apps ?? []).slice(0, 6)) {
    if (!app.name || !app.url) continue;
    const excerpt = `[F-Droid Android Directory] ${app.name}: ${app.summary ?? ""}`.slice(0, 420);
    fdroidItems.push({
      platform: "Android",
      evidenceClass: "A",
      themeSlug: deriveDynamicThemeSlug(excerpt, pack.code, customTopic),
      sourceUrl: app.url,
      domainHost: "f-droid.org",
      publishedDate: new Date().toISOString().slice(0, 10),
      nativeExcerpt: excerpt,
      englishTranslation: excerpt,
      hasHardForcingEvent: detectForcingEvent(excerpt),
    });
    fdCount++;
  }

  queryLogs.push({
    platform: "Android",
    evidenceClass: "A",
    queryOrEndpoint: fdroidSearchUrl,
    targetDomain: "search.f-droid.org",
    resultsCount: fdCount,
    executedAt: new Date().toISOString(),
  });

  return { playItems, fdroidItems };
}

/**
 * 3. Free Live User Problem & Forum Collector: PullPush Dynamic Country Search (no pre-loaded subreddits).
 */
async function fetchLiveRedditAndPullPush(
  pack: CountryPackSeed,
  customTopic: string | undefined,
  selectedPlatforms: TargetPlatform[],
  queryLogs: ExecutedQueryLog[]
): Promise<Omit<RawHarvestedItem, "evidenceCode">[]> {
  const results: Omit<RawHarvestedItem, "evidenceCode">[] = [];
  const topic = customTopic?.trim();

  const tasks: Array<{
    endpoint: string;
    domain: string;
    platform: TargetPlatform;
  }> = [
    {
      endpoint: `https://api.pullpush.io/reddit/search/submission/?q=${encodeURIComponent(
        topic ? `(${pack.name}) AND (${topic})` : `(${pack.name}) AND (tax OR gst OR vat OR invoice OR compliance OR software)`
      )}&size=20`,
      domain: "reddit.com",
      platform: "Web / SaaS",
    },
    {
      endpoint: `https://api.pullpush.io/reddit/search/submission/?q=${encodeURIComponent(
        topic ? `(${pack.name}) AND (${topic}) AND (alternative OR issue)` : `(${pack.name}) AND (accounting OR payroll OR subscription OR billing OR spreadsheet)`
      )}&size=20`,
      domain: "reddit.com",
      platform: "Web / SaaS",
    },
  ];

  if (selectedPlatforms.includes("Android")) {
    tasks.push({
      endpoint: `https://api.pullpush.io/reddit/search/submission/?q=${encodeURIComponent(
        topic ? `(${pack.name}) AND (${topic}) AND android` : `(${pack.name}) AND (android app) AND (bug OR crash OR alternative OR payment)`
      )}&size=15`,
      domain: "reddit.com",
      platform: "Android",
    });
  }
  if (selectedPlatforms.includes("iOS")) {
    tasks.push({
      endpoint: `https://api.pullpush.io/reddit/search/submission/?q=${encodeURIComponent(
        topic ? `(${pack.name}) AND (${topic}) AND ios` : `(${pack.name}) AND (ios OR iphone app) AND (bug OR crash OR subscription OR alternative)`
      )}&size=15`,
      domain: "reddit.com",
      platform: "iOS",
    });
  }

  await Promise.all(
    tasks.map(async (task) => {
      const json = await fetchJsonWithTimeout<{
        data?: Array<{
          title?: string;
          selftext?: string;
          permalink?: string;
          subreddit?: string;
          created_utc?: number;
        }>;
      }>(task.endpoint, 5500);

      let count = 0;
      for (const post of json?.data ?? []) {
        if (!post?.title || !post?.permalink) continue;
        const body = (post.selftext ?? "").replace(/\[removed\]|\[deleted\]/gi, "").trim();
        const text = `[r/${post.subreddit ?? "reddit"}] ${post.title}${
          body ? ` — ${body.slice(0, 240)}` : ""
        }`
          .replace(/\s+/g, " ")
          .trim();
        const sourceUrl = `https://www.reddit.com${post.permalink}`;
        if (!isVerifiedPublicUrl(sourceUrl) || isNoisyOffTopicThread(text, post.subreddit)) continue;
        const createdDate = post.created_utc
          ? new Date(post.created_utc * 1000).toISOString().slice(0, 10)
          : new Date().toISOString().slice(0, 10);

        results.push({
          platform: task.platform,
          evidenceClass: "A",
          themeSlug: deriveDynamicThemeSlug(text, pack.code, customTopic),
          sourceUrl: `https://www.reddit.com${post.permalink}`,
          domainHost: "reddit.com",
          publishedDate: createdDate,
          nativeExcerpt: text.slice(0, 420),
          englishTranslation: text.slice(0, 420),
          hasHardForcingEvent: detectForcingEvent(text),
        });
        count++;
      }

      queryLogs.push({
        platform: task.platform,
        evidenceClass: "A",
        queryOrEndpoint: task.endpoint,
        targetDomain: task.domain,
        resultsCount: count,
        executedAt: new Date().toISOString(),
      });
    })
  );

  return results;
}

/**
 * 4. Free Live StackExchange + Hacker News + GitHub Tech & User Forums (Class A).
 */
async function fetchLiveTechForums(
  pack: CountryPackSeed,
  customTopic: string | undefined,
  selectedPlatforms: TargetPlatform[],
  queryLogs: ExecutedQueryLog[]
): Promise<{
  hnItems: Omit<RawHarvestedItem, "evidenceCode">[];
  seItems: Omit<RawHarvestedItem, "evidenceCode">[];
  ghItems: Omit<RawHarvestedItem, "evidenceCode">[];
}> {
  const hnItems: Omit<RawHarvestedItem, "evidenceCode">[] = [];
  const seItems: Omit<RawHarvestedItem, "evidenceCode">[] = [];
  const ghItems: Omit<RawHarvestedItem, "evidenceCode">[] = [];

  const topic = customTopic?.trim();
  const hnQueries = topic
    ? [`${pack.name} ${topic}`, `${topic} software`]
    : [`${pack.name} tax compliance`, `${pack.name} invoicing software`];

  const seSites: Array<{ site: string; platform: TargetPlatform; q: string }> = [
    { site: "stackoverflow", platform: "Web / SaaS", q: topic || `${pack.name} invoice tax api` },
    ...(selectedPlatforms.includes("Android")
      ? [{ site: "android", platform: "Android" as TargetPlatform, q: topic || "banking notification sync" }]
      : []),
    ...(selectedPlatforms.includes("iOS")
      ? [{ site: "apple", platform: "iOS" as TargetPlatform, q: topic || "subscription cancel store" }]
      : []),
  ];

  const ghEndpoint = `https://api.github.com/search/issues?q=${encodeURIComponent(
    topic ? `${topic} ${pack.name}` : `${pack.name} invoice tax android billing`
  )}&sort=updated&per_page=15`;

  await Promise.all([
    ...hnQueries.map(async (q) => {
      const endpoint = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(
        q
      )}&tags=story&hitsPerPage=15`;
      const json = await fetchJsonWithTimeout<{
        hits?: Array<{
          objectID?: string;
          title?: string;
          url?: string;
          story_text?: string;
          created_at?: string;
        }>;
      }>(endpoint, 5000);

      let count = 0;
      for (const hit of json?.hits ?? []) {
        if (!hit.title || !hit.objectID) continue;
        const link =
          hit.url && /^https?:\/\//i.test(hit.url)
            ? hit.url
            : `https://news.ycombinator.com/item?id=${hit.objectID}`;
        const text = hit.story_text
          ? `${hit.title} — ${decodeHtmlOrXmlEntities(hit.story_text).slice(0, 220)}`
          : hit.title;

        hnItems.push({
          platform: "Web / SaaS",
          evidenceClass: /alternative|pricing|competitor|saas/i.test(text) ? "D" : "A",
          themeSlug: deriveDynamicThemeSlug(text, pack.code, customTopic),
          sourceUrl: link,
          domainHost: extractHost(link),
          publishedDate: (hit.created_at ?? new Date().toISOString()).slice(0, 10),
          nativeExcerpt: text.slice(0, 420),
          englishTranslation: text.slice(0, 420),
          hasHardForcingEvent: detectForcingEvent(text),
        });
        count++;
      }

      queryLogs.push({
        platform: "Web / SaaS",
        evidenceClass: "A",
        queryOrEndpoint: endpoint,
        targetDomain: "hn.algolia.com",
        resultsCount: count,
        executedAt: new Date().toISOString(),
      });
    }),

    ...seSites.map(async (spec) => {
      const endpoint = `https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=relevance&q=${encodeURIComponent(
        spec.q
      )}&site=${spec.site}&pagesize=8`;
      const json = await fetchJsonWithTimeout<{
        items?: Array<{
          title?: string;
          link?: string;
          creation_date?: number;
          tags?: string[];
        }>;
      }>(endpoint, 5000);

      let count = 0;
      for (const item of json?.items ?? []) {
        if (!item.title || !item.link) continue;
        const cleanTitle = decodeHtmlOrXmlEntities(item.title);
        const excerpt = `[${spec.site}.stackexchange.com] ${cleanTitle}${
          item.tags?.length ? ` (${item.tags.slice(0, 3).join(", ")})` : ""
        }`.slice(0, 420);
        seItems.push({
          platform: spec.platform,
          evidenceClass: "A",
          themeSlug: deriveDynamicThemeSlug(excerpt, pack.code, customTopic),
          sourceUrl: item.link,
          domainHost: `${spec.site}.stackexchange.com`,
          publishedDate: item.creation_date
            ? new Date(item.creation_date * 1000).toISOString().slice(0, 10)
            : new Date().toISOString().slice(0, 10),
          nativeExcerpt: excerpt,
          englishTranslation: excerpt,
          hasHardForcingEvent: detectForcingEvent(excerpt),
        });
        count++;
      }

      queryLogs.push({
        platform: spec.platform,
        evidenceClass: "A",
        queryOrEndpoint: endpoint,
        targetDomain: `${spec.site}.stackexchange.com`,
        resultsCount: count,
        executedAt: new Date().toISOString(),
      });
    }),

    (async () => {
      const json = await fetchJsonWithTimeout<{
        items?: Array<{
          title?: string;
          body?: string;
          html_url?: string;
          created_at?: string;
        }>;
      }>(ghEndpoint, 5500);

      let count = 0;
      for (const issue of json?.items ?? []) {
        if (!issue.title || !issue.html_url) continue;
        const text = `${issue.title}${issue.body ? ` — ${issue.body.slice(0, 220)}` : ""}`
          .replace(/\s+/g, " ")
          .trim();
        let platform: TargetPlatform = "Web / SaaS";
        if (selectedPlatforms.includes("Android") && /android|kotlin|play store|gradle/i.test(text)) {
          platform = "Android";
        } else if (selectedPlatforms.includes("iOS") && /ios|swift|xcode|app store/i.test(text)) {
          platform = "iOS";
        }

        ghItems.push({
          platform,
          evidenceClass: "A",
          themeSlug: deriveDynamicThemeSlug(text, pack.code, customTopic),
          sourceUrl: issue.html_url,
          domainHost: "github.com",
          publishedDate: (issue.created_at ?? new Date().toISOString()).slice(0, 10),
          nativeExcerpt: text.slice(0, 420),
          englishTranslation: text.slice(0, 420),
          hasHardForcingEvent: detectForcingEvent(text),
        });
        count++;
      }

      queryLogs.push({
        platform: selectedPlatforms.includes("Android") ? "Android" : "Web / SaaS",
        evidenceClass: "A",
        queryOrEndpoint: ghEndpoint,
        targetDomain: "api.github.com",
        resultsCount: count,
        executedAt: new Date().toISOString(),
      });
    })(),
  ]);

  return { hnItems, seItems, ghItems };
}

const REGULATORY_TERMS_BY_HL: Record<string, string> = {
  en: "tax compliance regulator fine deadline",
  fr: "impôts conformité réglementation amende obligation",
  de: "Finanzamt Pflicht DSGVO Strafe Regulierung",
  nl: "Belastingdienst wetgeving boete verplichting toezichthouder",
  sv: "Skatteverket moms regler böter lagkrav",
  no: "Skatteetaten skatt pålegg regelverk bot",
  da: "Skat moms lovkrav bøde regulering",
  ja: "国税庁 インボイス 義務化 行政処分 法改正",
  es: "impuestos factura electrónica Verifactu SAT multa obligación",
  it: "Agenzia Entrate fatturazione elettronica sanzione obbligo fisco",
  pt: "Autoridade Tributária imposto faturação multa obrigação LGPD",
  pl: "KSeF urząd skarbowy podatek kara obowiązek księgowość",
  ko: "국세청 세금계산서 개인정보보호 과태료 의무화",
  id: "pajak e-Faktur CoreTax UMKM regulasi denda wajib",
  th: "กรมสรรพากร ภาษี e-Tax กฎหมาย คุ้มครองข้อมูล ปรับ",
  vi: "thuế hóa đơn điện tử quy định xử phạt bắt buộc",
  tr: "GİB e-fatura vergi KVKK ceza zorunluluk uyum",
  ro: "ANAF e-Factura TVA amendă obligație conformitate",
  cs: "finanční úřad DPH pokuta povinnost účetnictví GDPR",
  el: "ΑΑΔΕ myDATA ΦΠΑ πρόστιμο υποχρέωση τιμολόγηση",
  bn: "এনবিআর ভ্যাট ট্যাক্স জরিমানা আইন নিয়ম",
  ar: "الضرائب الفاتورة الإلكترونية غرامة التزام قانون",
  ne: "आन्तरिक राजस्व कर भ्याट जरिवाना नियम",
};

const STATS_TERMS_BY_HL: Record<string, string> = {
  en: "government SME business statistics report",
  fr: "statistiques entreprises PME rapport économique",
  de: "Statistik Unternehmen KMU Wirtschaftsbericht",
  nl: "statistieken bedrijven MKB economisch rapport",
  sv: "statistik företag ekonomi rapport",
  no: "statistikk bedrifter økonomi rapport",
  da: "statistik virksomheder økonomi rapport",
  ja: "統計 中小企業 調査 経済白書",
  es: "estadísticas pymes empresas informe económico INE",
  it: "statistiche imprese PMI rapporto economico ISTAT",
  pt: "estatísticas PME empresas relatório económico INE IBGE",
  pl: "statystyki GUS małe firmy raport gospodarczy",
  ko: "통계청 중소기업 경제 보고서 조사",
  id: "BPS statistik UMKM ekonomi laporan pemerintah",
  th: "สำนักงานสถิติแห่งชาติ เศรษฐกิจ SME รายงาน",
  vi: "Tổng cục Thống kê doanh nghiệp vừa và nhỏ báo cáo",
  tr: "TÜİK KOBİ ekonomi istatistik raporu",
  ro: "INS statistici IMM raport economic România",
  cs: "ČSÚ statistika podniky ekonomická zpráva",
  el: "ΕΛΣΤΑΤ στατιστικά επιχειρήσεις οικονομική έκθεση",
  bn: "বিবিএস অর্থনীতি ব্যবসা পরিসংখ্যান প্রতিবেদন",
  ar: "الجهاز المركزي للإحصاء اقتصاد شركات تقرير",
  ne: "तथ्याङ्क विभाग आर्थिक व्यवसाय प्रतिवेदन",
};

const WATCHDOG_TERMS_BY_HL: Record<string, string> = {
  en: "consumer complaint watchdog protection recall",
  fr: "consommateur plainte réclamation autorité fraude",
  de: "Verbraucherschutz Beschwerde Warnung Aufsicht",
  nl: "consument klacht toezichthouder waarschuwing misstand",
  sv: "konsument klagomål tillsyn varning",
  no: "forbruker klage tilsyn advarsel",
  da: "forbruger klage tilsyn advarsel",
  ja: "消費者庁 苦情 相談 リコール 注意喚起",
  es: "consumidor queja reclamación OCU fraude alerta",
  it: "consumatori reclamo AGCM truffa segnalazione",
  pt: "consumidor reclamação DECO PROCON fraude alerta",
  pl: "konsument skarga UOKiK reklamacja ostrzeżenie",
  ko: "소비자원 불만 피해구제 환불 주의경보",
  id: "konsumen keluhan YLKI BPKN penipuan pengaduan",
  th: "สคบ ร้องเรียน ผู้บริโภค เตือนภัย โกง",
  vi: "người tiêu dùng khiếu nại bảo vệ cảnh báo",
  tr: "tüketici şikayet bakanlık dolandırıcılık uyarı",
  ro: "ANPC protecția consumatorilor reclamație avertisment",
  cs: "ČOI spotřebitel stížnost reklamace varování",
  el: "συνήγορος καταναλωτή καταγγελία απάτη προειδοποίηση",
  bn: "ভোক্তা অধিকার অভিযোগ প্রতারণা সতর্কতা",
  ar: "حماية المستهلك شكوى بلاغ تحذير غش",
  ne: "उपभोक्ता उजुरी ठगी चेतावनी",
};

const CIVIC_TERMS_BY_HL: Record<string, string> = {
  en: "entrepreneur SME startup ombudsman civic petition",
  fr: "entrepreneur PME startup médiateur pétition citoyenne",
  de: "Gründer Mittelstand Startup Bürgerbeauftragter Petition",
  nl: "ondernemer MKB startup ombudsman petitie",
  sv: "företagare startup ombudsman namninsamling",
  no: "gründer SMB startup sivilombud opprop",
  da: "iværksætter SMV startup ombudsmand borgerforslag",
  ja: "起業家 中小企業 スタートアップ 請願 行政監視",
  es: "emprendedor autónomo pyme startup defensor pueblo",
  it: "imprenditore PMI startup difensore civico petizione",
  pt: "empreendedor PME startup provedor justiça petição",
  pl: "przedsiębiorca JDG startup rzecznik petycja",
  ko: "창업자 소상공인 스타트업 옴부즈만 국민청원",
  id: "pengusaha UMKM startup ombudsman petisi",
  th: "ผู้ประกอบการ สตาร์ทอัพ ผู้ตรวจการแผ่นดิน ร้องเรียน",
  vi: "khởi nghiệp doanh nghiệp nhỏ kiến nghị thanh tra",
  tr: "girişimci KOBİ startup kamu denetçiliği dilekçe",
  ro: "antreprenor IMM startup avocatul poporului petiție",
  cs: "podnikatel OSVČ startup ombudsman petice",
  el: "επιχειρηματίας ΜΜΕ startup συνήγορος πολίτη",
  bn: "উদ্যোক্তা এসএমই স্টার্টআপ ন্যায়পাল আবেদন",
  ar: "رواد الأعمال شركات ناشئة شكاوى مبادرة",
  ne: "उद्यमी स्टार्टअप व्यवसाय उजुरी",
};

function parseGoogleNewsRssItems(xml: string, limit = 12): Array<{
  title: string;
  link: string;
  desc: string;
  publisher: string;
  sourceUrl: string;
  dynamicHost: string;
  publishedDate: string;
}> {
  const out: Array<{
    title: string;
    link: string;
    desc: string;
    publisher: string;
    sourceUrl: string;
    dynamicHost: string;
    publishedDate: string;
  }> = [];
  const itemMatches = xml.match(/<item>[\s\S]*?<\/item>/g) ?? [];
  for (const block of itemMatches.slice(0, limit)) {
    const titleRaw = block.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "";
    const linkRaw = block.match(/<link>([\s\S]*?)<\/link>/)?.[1] ?? "";
    const pubRaw = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] ?? "";
    const descRaw = block.match(/<description>([\s\S]*?)<\/description>/)?.[1] ?? "";
    const sourceNameRaw = block.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1] ?? "";
    const sourceUrlRaw = block.match(/<source[^>]+url="([^"]+)"/)?.[1] ?? "";

    const title = decodeHtmlOrXmlEntities(titleRaw);
    const link = linkRaw.trim();
    if (!title || !/^https?:\/\//i.test(link)) continue;

    const desc = decodeHtmlOrXmlEntities(descRaw);
    const publisher = decodeHtmlOrXmlEntities(sourceNameRaw);
    const dynamicHost = sourceUrlRaw ? extractHost(sourceUrlRaw) : extractHost(link);
    const dateMs = Date.parse(pubRaw);
    const publishedDate = !Number.isNaN(dateMs)
      ? new Date(dateMs).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10);

    out.push({
      title,
      link,
      desc,
      publisher,
      sourceUrl: sourceUrlRaw.trim() || link,
      dynamicHost,
      publishedDate,
    });
  }
  return out;
}

/**
 * 5a. Step 1 Country Foundation & Macro Context Harvester (100% Dynamic per Country):
 * - Discovers official national portals across 3 standardized groups (Open Government & Statistics,
 *   Consumer Complaints & Watchdogs, Entrepreneur & Civic Portals) via Wikidata P856 + geo News RSS.
 * - Executes identical 3 Macro Context horizon queries (Past 1M, Past 3M, Past 6M) dynamically per country.
 */
async function fetchLiveStep1PortalsAndMacroContext(
  pack: CountryPackSeed,
  selectedPlatforms: TargetPlatform[],
  customTopic: string | undefined,
  queryLogs: ExecutedQueryLog[]
): Promise<Omit<RawHarvestedItem, "evidenceCode">[]> {
  const results: Omit<RawHarvestedItem, "evidenceCode">[] = [];
  const step1Platform: TargetPlatform = selectedPlatforms.includes("Web / SaaS")
    ? "Web / SaaS"
    : selectedPlatforms[0];
  const topicSuffix = customTopic?.trim() ? ` ${customTopic.trim()}` : "";
  const cc = pack.code.toLowerCase();

  // Part A: Official Country Portal Discovery via Wikidata P856 (sequential 3-call throttle to avoid 429)
  const portalSpecs: Array<{
    groupTag: string;
    groupLabel: string;
    searchQuery: string;
    evidenceClass: EvidenceClass;
    themeSlug: string;
  }> = [
    {
      groupTag: "Open Government & Statistics",
      groupLabel: "Official statistics & open data portal",
      searchQuery: `${pack.name} statistics`,
      evidenceClass: "C",
      themeSlug: `${cc}-open-government-statistics`,
    },
    {
      groupTag: "Consumer Complaints & Watchdogs",
      groupLabel: "Consumer protection & watchdog portal",
      searchQuery: `${pack.name} consumer protection`,
      evidenceClass: "B",
      themeSlug: `${cc}-consumer-complaints-watchdogs`,
    },
    {
      groupTag: "Entrepreneur & Civic Portals",
      groupLabel: "National ombudsman & civic/SME portal",
      searchQuery: `${pack.name} ombudsman`,
      evidenceClass: "A",
      themeSlug: `${cc}-entrepreneur-civic-portals`,
    },
  ];

  const wikidataTask = (async () => {
    const activeSession = getActiveFetchSession();
    if (isCloudflareWorkersRuntime() && activeSession && activeSession.remainingBudget() < 14) {
      return;
    }
    const discoveredIds = new Map<
      string,
      {
        label: string;
        description?: string;
        spec: (typeof portalSpecs)[number];
      }
    >();

    for (const spec of portalSpecs) {
      const searchUrl = `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(
        spec.searchQuery
      )}&language=en&limit=2&format=json`;
      const searchJson = await fetchJsonWithTimeout<{
        search?: Array<{ id?: string; label?: string; description?: string }>;
      }>(searchUrl, 3500);
      for (const hit of searchJson?.search ?? []) {
        if (hit.id && hit.label && !discoveredIds.has(hit.id)) {
          discoveredIds.set(hit.id, {
            label: hit.label,
            description: hit.description,
            spec,
          });
        }
      }
    }

    if (discoveredIds.size > 0) {
      const entityUrl = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${Array.from(
        discoveredIds.keys()
      ).join("|")}&props=claims|labels&languages=en&format=json`;
      const entityJson = await fetchJsonWithTimeout<{
        entities?: Record<
          string,
          {
            claims?: {
              P856?: Array<{ mainsnak?: { datavalue?: { value?: string } } }>;
            };
          }
        >;
      }>(entityUrl, 3500);

      let officialCount = 0;
      for (const [qid, meta] of discoveredIds.entries()) {
        const officialUrl = entityJson?.entities?.[qid]?.claims?.P856?.[0]?.mainsnak?.datavalue?.value;
        if (!officialUrl || !/^https?:\/\//i.test(officialUrl)) continue;
        const host = extractHost(officialUrl);
        const excerpt = `[Step 1 · ${meta.spec.groupTag}] ${meta.label} (${host}) — ${
          meta.description || meta.spec.groupLabel
        } in ${pack.name}`;
        results.push({
          platform: step1Platform,
          evidenceClass: meta.spec.evidenceClass,
          themeSlug: meta.spec.themeSlug,
          sourceUrl: officialUrl,
          domainHost: host,
          publishedDate: new Date().toISOString().slice(0, 10),
          nativeExcerpt: excerpt.slice(0, 420),
          englishTranslation: excerpt.slice(0, 420),
          hasHardForcingEvent: meta.spec.evidenceClass === "B",
        });
        officialCount++;
      }

      queryLogs.push({
        platform: step1Platform,
        evidenceClass: "C",
        queryOrEndpoint: entityUrl,
        targetDomain: "www.wikidata.org",
        resultsCount: officialCount,
        executedAt: new Date().toISOString(),
      });
    }
  })();

  // Part B: Dynamic Google News Portal Feed Discovery across 3 Step 1 Portal Groups + 3 Macro Horizons
  const nativeWatchdog = WATCHDOG_TERMS_BY_HL[pack.hl] ?? WATCHDOG_TERMS_BY_HL.en;
  const nativeCivic = CIVIC_TERMS_BY_HL[pack.hl] ?? CIVIC_TERMS_BY_HL.en;
  const nativeStats = STATS_TERMS_BY_HL[pack.hl] ?? STATS_TERMS_BY_HL.en;

  const gnewsSpecs: Array<{
    q: string;
    hl: string;
    prefix: string;
    evidenceClass: EvidenceClass;
    themeSlug: string;
    forceEvent: boolean;
    limit: number;
  }> = [
    {
      q: `"${pack.name}" ("open data" OR statistics OR census OR ${nativeStats.split(" ")[0]})${topicSuffix}`,
      hl: pack.hl,
      prefix: "[Step 1 · Open Government & Statistics]",
      evidenceClass: "C",
      themeSlug: `${cc}-open-government-statistics`,
      forceEvent: false,
      limit: 4,
    },
    {
      q: `"${pack.name}" (${nativeWatchdog.split(" ").slice(0, 3).join(" OR ")} OR "consumer complaint" OR watchdog)${topicSuffix}`,
      hl: pack.hl,
      prefix: "[Step 1 · Consumer Complaints & Watchdogs]",
      evidenceClass: "B",
      themeSlug: `${cc}-consumer-complaints-watchdogs`,
      forceEvent: true,
      limit: 4,
    },
    {
      q: `"${pack.name}" (${nativeCivic.split(" ").slice(0, 3).join(" OR ")} OR entrepreneur OR SME OR ombudsman OR petition)${topicSuffix}`,
      hl: pack.hl,
      prefix: "[Step 1 · Entrepreneur & Civic Portals]",
      evidenceClass: "A",
      themeSlug: `${cc}-entrepreneur-civic-portals`,
      forceEvent: false,
      limit: 4,
    },
    // Identical 3 Macro Context Horizons for EVERY selected country
    {
      q: `"${pack.name}" (inflation OR "cost of living" OR "business investment" OR housing OR immigration) when:30d`,
      hl: "en",
      prefix: "[Macro 1M · Immediate Economic & Social Strain]",
      evidenceClass: "C",
      themeSlug: `${cc}-macro-1m-economic-social-strain`,
      forceEvent: true,
      limit: 4,
    },
    {
      q: `"${pack.name}" (infrastructure OR logistics OR "supply chain" OR drought OR traffic OR construction) when:90d`,
      hl: "en",
      prefix: "[Macro 3M · Infrastructure & Supply Chain Bottlenecks]",
      evidenceClass: "C",
      themeSlug: `${cc}-macro-3m-infrastructure-supply`,
      forceEvent: false,
      limit: 4,
    },
    {
      q: `"${pack.name}" ("energy transition" OR "labor shortage" OR "skills shortage" OR exports OR trade) when:180d`,
      hl: "en",
      prefix: "[Macro 6M · Macro Transitions & Geopolitics]",
      evidenceClass: "B",
      themeSlug: `${cc}-macro-6m-transitions-geopolitics`,
      forceEvent: true,
      limit: 4,
    },
  ];

  const activeGnewsSpecs = isCloudflareWorkersRuntime()
    ? gnewsSpecs.slice(0, 2)
    : gnewsSpecs;
  const glUpper = pack.gl.toUpperCase();

  await Promise.all([
    wikidataTask,
    ...activeGnewsSpecs.map(async (spec) => {
      const endpoint = `https://news.google.com/rss/search?q=${encodeURIComponent(
        spec.q
      )}&hl=${spec.hl}&gl=${glUpper}&ceid=${glUpper}:${spec.hl}`;
      const xml = await fetchTextWithTimeout(endpoint, 7000);
      let count = 0;

      if (xml) {
        const parsed = parseGoogleNewsRssItems(xml, spec.limit);
        for (const item of parsed) {
          const excerpt = `${spec.prefix} [${item.publisher || item.dynamicHost}] ${item.title}`.slice(
            0,
            420
          );
          results.push({
            platform: step1Platform,
            evidenceClass: spec.evidenceClass,
            themeSlug: spec.themeSlug,
            sourceUrl: item.link,
            domainHost: item.dynamicHost,
            publishedDate: item.publishedDate,
            nativeExcerpt: excerpt,
            englishTranslation: excerpt,
            hasHardForcingEvent: spec.forceEvent || detectForcingEvent(excerpt),
          });
          count++;
        }
      }

      queryLogs.push({
        platform: step1Platform,
        evidenceClass: spec.evidenceClass,
        queryOrEndpoint: endpoint,
        targetDomain: "news.google.com",
        resultsCount: count,
        executedAt: new Date().toISOString(),
      });
    }),
  ]);

  return results;
}

/**
 * 5. Free Live Dynamic Class A (User/Forum Pain), Class B (Government Regulators) & Class C (National Stats)
 * via Geo-Locked Google News RSS (`gl` + `hl` per selected country, zero pre-loaded websites).
 */
async function fetchLiveCountryNewsAndGovPortals(
  pack: CountryPackSeed,
  customTopic: string | undefined,
  queryLogs: ExecutedQueryLog[]
): Promise<Omit<RawHarvestedItem, "evidenceCode">[]> {
  const results: Omit<RawHarvestedItem, "evidenceCode">[] = [];
  const topic = customTopic?.trim();
  const nativeReg = REGULATORY_TERMS_BY_HL[pack.hl] ?? REGULATORY_TERMS_BY_HL.en;
  const nativeStats = STATS_TERMS_BY_HL[pack.hl] ?? STATS_TERMS_BY_HL.en;

  const queries: Array<{
    q: string;
    hl: string;
    evidenceClass: EvidenceClass;
    forceEvent: boolean;
  }> = [
    // Class A: Dynamic local complaint & software friction discovery
    ...(topic
      ? [
          {
            q: `${pack.name} ${topic} problem OR complaint OR software`,
            hl: pack.hl,
            evidenceClass: "A" as EvidenceClass,
            forceEvent: false,
          },
        ]
      : pack.nativePainQueries.slice(0, 2).map((q) => ({
          q,
          hl: pack.hl,
          evidenceClass: "A" as EvidenceClass,
          forceEvent: detectForcingEvent(q),
        }))),
    // Class B: Dynamic Regulatory, Tax & Consumer Watchdog discovery (native language + English geo fallback)
    {
      q: topic ? `${pack.name} ${topic} ${nativeReg.split(" ")[0]}` : nativeReg,
      hl: pack.hl,
      evidenceClass: "B",
      forceEvent: true,
    },
    ...(pack.hl !== "en"
      ? [
          {
            q: `${pack.name} ${topic || "tax compliance privacy regulator fine"}`,
            hl: "en",
            evidenceClass: "B" as EvidenceClass,
            forceEvent: true,
          },
        ]
      : [
          {
            q: `${pack.name} ${topic || "data protection privacy regulator enforcement"}`,
            hl: "en",
            evidenceClass: "B" as EvidenceClass,
            forceEvent: true,
          },
        ]),
    // Class C: Dynamic Government & National Statistics discovery
    {
      q: topic ? `${pack.name} ${topic} ${nativeStats.split(" ")[0]}` : nativeStats,
      hl: pack.hl,
      evidenceClass: "C",
      forceEvent: false,
    },
  ];

  const activeNewsQueries = isCloudflareWorkersRuntime()
    ? queries.slice(0, 3)
    : queries;
  const glUpper = pack.gl.toUpperCase();

  await Promise.all(
    activeNewsQueries.map(async (spec) => {
      const endpoint = `https://news.google.com/rss/search?q=${encodeURIComponent(
        spec.q
      )}&hl=${spec.hl}&gl=${glUpper}&ceid=${glUpper}:${spec.hl}`;
      const xml = await fetchTextWithTimeout(endpoint, 7000);
      let count = 0;

      if (xml) {
        const itemMatches = xml.match(/<item>[\s\S]*?<\/item>/g) ?? [];
        for (const block of itemMatches.slice(0, 12)) {
          const titleRaw = block.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "";
          const linkRaw = block.match(/<link>([\s\S]*?)<\/link>/)?.[1] ?? "";
          const pubRaw = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] ?? "";
          const descRaw = block.match(/<description>([\s\S]*?)<\/description>/)?.[1] ?? "";
          const sourceNameRaw = block.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1] ?? "";
          const sourceUrlRaw = block.match(/<source[^>]+url="([^"]+)"/)?.[1] ?? "";

          const title = decodeHtmlOrXmlEntities(titleRaw);
          const link = linkRaw.trim();
          if (!title || !/^https?:\/\//i.test(link)) continue;

          const desc = decodeHtmlOrXmlEntities(descRaw);
          const publisher = decodeHtmlOrXmlEntities(sourceNameRaw);
          const dynamicHost = sourceUrlRaw ? extractHost(sourceUrlRaw) : extractHost(link);
          const excerpt = `[${publisher || dynamicHost}] ${
            desc && desc !== title ? `${title} — ${desc}` : title
          }`.slice(0, 420);

          const dateMs = Date.parse(pubRaw);
          const publishedDate = !Number.isNaN(dateMs)
            ? new Date(dateMs).toISOString().slice(0, 10)
            : new Date().toISOString().slice(0, 10);

          results.push({
            platform: "Web / SaaS",
            evidenceClass: spec.evidenceClass,
            themeSlug: deriveDynamicThemeSlug(excerpt, pack.code, customTopic),
            sourceUrl: link,
            domainHost: dynamicHost,
            publishedDate,
            nativeExcerpt: excerpt,
            englishTranslation: excerpt,
            hasHardForcingEvent: spec.forceEvent || detectForcingEvent(excerpt),
          });
          count++;
        }
      }

      queryLogs.push({
        platform: "Web / SaaS",
        evidenceClass: spec.evidenceClass,
        queryOrEndpoint: endpoint,
        targetDomain: "news.google.com",
        resultsCount: count,
        executedAt: new Date().toISOString(),
      });
    })
  );

  return results;
}

/**
 * 6. Free Live Official Government Macro Stats (World Bank Open Data API v2 + Localized Wikipedia, Class C).
 * Guarantees active live Class C macro/government statistics for every Tier-1 country.
 */
async function fetchLiveOpenDataStats(
  pack: CountryPackSeed,
  customTopic: string | undefined,
  queryLogs: ExecutedQueryLog[]
): Promise<Omit<RawHarvestedItem, "evidenceCode">[]> {
  const results: Omit<RawHarvestedItem, "evidenceCode">[] = [];

  const wbEndpoint = `https://api.worldbank.org/v2/country/${pack.iso2}/indicator/NY.GDP.PCAP.CD;IT.NET.USER.ZS;GC.TAX.TOTL.GD.ZS;FP.CPI.TOTL.ZG?format=json&mrv=1&source=2`;
  const wikiHost = `${pack.hl}.wikipedia.org`;
  const wikiBaseUrl = `https://${wikiHost}`;
  const wikiSearchQuery = customTopic?.trim()
    ? `${pack.name} ${customTopic.trim()}`
    : pack.hl !== "en"
      ? pack.nativePainQueries[0]?.split(/\s+/).slice(0, 3).join(" ") || pack.name
      : `${pack.name} tax compliance regulation`;
  const wikiEndpoint = `${wikiBaseUrl}/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
    wikiSearchQuery
  )}&format=json&srlimit=8`;

  const [wbJson, wikiJson] = await Promise.all([
    fetchJsonWithTimeout<unknown[]>(wbEndpoint, 5500),
    fetchJsonWithTimeout<{
      query?: {
        search?: Array<{ title?: string; pageid?: number; snippet?: string; timestamp?: string }>;
      };
    }>(wikiEndpoint, 5500),
  ]);

  let wbCount = 0;
  const wbRows = Array.isArray(wbJson) && Array.isArray(wbJson[1]) ? wbJson[1] : [];
  for (const row of wbRows as Array<{
    date?: string;
    value?: number | null;
    indicator?: { id?: string; value?: string };
  }>) {
    if (row.value === null || row.value === undefined) continue;
    const indicatorName = row.indicator?.value ?? "National Macro Indicator";
    const indicatorId = row.indicator?.id ?? "IND";
    const valFormatted =
      typeof row.value === "number" ? Number(row.value.toFixed(2)).toLocaleString() : String(row.value);
    const excerpt = `[Class C Government/Macro Stat · World Bank ${pack.name} (${row.date})] ${indicatorName}: ${valFormatted}`;

    results.push({
      platform: "Web / SaaS",
      evidenceClass: "C",
      themeSlug: deriveDynamicThemeSlug(`${indicatorName} tax`, pack.code, customTopic),
      sourceUrl: `https://data.worldbank.org/indicator/${indicatorId}?locations=${pack.iso2.toUpperCase()}`,
      domainHost: "data.worldbank.org",
      publishedDate: `${row.date ?? "2025"}-01-01`,
      nativeExcerpt: excerpt,
      englishTranslation: excerpt,
      hasHardForcingEvent: true,
    });
    wbCount++;
  }
  queryLogs.push({
    platform: "Web / SaaS",
    evidenceClass: "C",
    queryOrEndpoint: wbEndpoint,
    targetDomain: "api.worldbank.org",
    resultsCount: wbCount,
    executedAt: new Date().toISOString(),
  });

  let wikiCount = 0;
  for (const hit of wikiJson?.query?.search ?? []) {
    if (!hit.title) continue;
    const cleanSnippet = decodeHtmlOrXmlEntities(hit.snippet ?? "");
    const excerpt = `[Class C Regulatory Reference · ${pack.name}] ${hit.title}: ${cleanSnippet}`;
    const url = `${wikiBaseUrl}/wiki/${encodeURIComponent(hit.title.replace(/\s+/g, "_"))}`;
    results.push({
      platform: "Web / SaaS",
      evidenceClass: "C",
      themeSlug: deriveDynamicThemeSlug(excerpt, pack.code, customTopic),
      sourceUrl: url,
      domainHost: wikiHost,
      publishedDate: (hit.timestamp ?? new Date().toISOString()).slice(0, 10),
      nativeExcerpt: excerpt.slice(0, 420),
      englishTranslation: excerpt.slice(0, 420),
      hasHardForcingEvent: detectForcingEvent(excerpt),
    });
    wikiCount++;
  }
  queryLogs.push({
    platform: "Web / SaaS",
    evidenceClass: "C",
    queryOrEndpoint: wikiEndpoint,
    targetDomain: wikiHost,
    resultsCount: wikiCount,
    executedAt: new Date().toISOString(),
  });

  // Regional Official Open Data JSON APIs (Eurostat, ONS UK, Data.gov)
  const regionalTasks: Promise<void>[] = [];
  const euroStatCodes = new Set([
    "NL", "DE", "FR", "IE", "SE", "DK", "NO", "CH",
    "ES", "IT", "PT", "PL", "AT", "BE",
  ]);
  if (euroStatCodes.has(pack.code)) {
    regionalTasks.push(
      (async () => {
        const euroUrl = `https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/prc_hicp_manr?geo=${pack.iso2}&coicop=CP00&lastTimePeriod=1`;
        const euroJson = await fetchJsonWithTimeout<{
          label?: string;
          updated?: string;
          value?: Record<string, number>;
          dimension?: { time?: { category?: { index?: Record<string, number> } } };
        }>(euroUrl, 5000);
        let euroCount = 0;
        const firstVal = euroJson?.value ? Object.values(euroJson.value)[0] : undefined;
        const firstPeriod = euroJson?.dimension?.time?.category?.index
          ? Object.keys(euroJson.dimension.time.category.index)[0]
          : undefined;
        if (firstVal !== undefined) {
          const excerpt = `[Class C Eurostat · ${pack.name}] ${
            euroJson?.label || "HICP Inflation (annual rate)"
          }${firstPeriod ? ` (${firstPeriod})` : ""}: ${firstVal}%`;
          results.push({
            platform: "Web / SaaS",
            evidenceClass: "C",
            themeSlug: deriveDynamicThemeSlug(`${excerpt} inflation`, pack.code, customTopic),
            sourceUrl: `https://ec.europa.eu/eurostat/databrowser/view/prc_hicp_manr/default/table?lang=en`,
            domainHost: "ec.europa.eu",
            publishedDate: (euroJson?.updated ?? new Date().toISOString()).slice(0, 10),
            nativeExcerpt: excerpt,
            englishTranslation: excerpt,
            hasHardForcingEvent: true,
          });
          euroCount = 1;
        }
        queryLogs.push({
          platform: "Web / SaaS",
          evidenceClass: "C",
          queryOrEndpoint: euroUrl,
          targetDomain: "ec.europa.eu/eurostat",
          resultsCount: euroCount,
          executedAt: new Date().toISOString(),
        });
      })()
    );
  }

  if (pack.code === "UK" || pack.iso2 === "GB") {
    regionalTasks.push(
      (async () => {
        const onsUrl = "https://api.beta.ons.gov.uk/v1/datasets?limit=5";
        const onsJson = await fetchJsonWithTimeout<{
          items?: Array<{
            id?: string;
            title?: string;
            description?: string;
            links?: { self?: { href?: string } };
          }>;
        }>(onsUrl, 5000);
        let onsCount = 0;
        for (const ds of onsJson?.items ?? []) {
          if (!ds.title || !ds.id) continue;
          const excerpt = `[Class C ONS UK Open Data] ${ds.title}${
            ds.description ? ` — ${ds.description.slice(0, 200)}` : ""
          }`.slice(0, 420);
          results.push({
            platform: "Web / SaaS",
            evidenceClass: "C",
            themeSlug: deriveDynamicThemeSlug(excerpt, pack.code, customTopic),
            sourceUrl: `https://www.ons.gov.uk/datasets/${ds.id}/editions/time-series/versions`,
            domainHost: "ons.gov.uk",
            publishedDate: new Date().toISOString().slice(0, 10),
            nativeExcerpt: excerpt,
            englishTranslation: excerpt,
            hasHardForcingEvent: false,
          });
          onsCount++;
        }
        queryLogs.push({
          platform: "Web / SaaS",
          evidenceClass: "C",
          queryOrEndpoint: onsUrl,
          targetDomain: "api.beta.ons.gov.uk",
          resultsCount: onsCount,
          executedAt: new Date().toISOString(),
        });
      })()
    );
  }

  if (pack.code === "US") {
    regionalTasks.push(
      (async () => {
        const dgovUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(
          `site:data.gov ${customTopic?.trim() || "economy housing census small business"}`
        )}&hl=en&gl=US&ceid=US:en`;
        const xml = await fetchTextWithTimeout(dgovUrl, 5000);
        let dgovCount = 0;
        if (xml) {
          for (const item of parseGoogleNewsRssItems(xml, 5)) {
            const excerpt = `[Class C Data.gov US] ${item.title}`.slice(0, 420);
            results.push({
              platform: "Web / SaaS",
              evidenceClass: "C",
              themeSlug: deriveDynamicThemeSlug(excerpt, pack.code, customTopic),
              sourceUrl: item.link,
              domainHost: item.dynamicHost || "data.gov",
              publishedDate: item.publishedDate,
              nativeExcerpt: excerpt,
              englishTranslation: excerpt,
              hasHardForcingEvent: false,
            });
            dgovCount++;
          }
        }
        queryLogs.push({
          platform: "Web / SaaS",
          evidenceClass: "C",
          queryOrEndpoint: dgovUrl,
          targetDomain: "data.gov",
          resultsCount: dgovCount,
          executedAt: new Date().toISOString(),
        });
      })()
    );
  }

  if (regionalTasks.length > 0) {
    await Promise.all(regionalTasks);
  }

  return results;
}

/**
 * 7. Optional Geo-Locked Google Serper Search (only runs if SERPER_API_KEY is configured).
 */
async function fetchLiveSerperResults(
  pack: CountryPackSeed,
  serperApiKey: string | undefined,
  customTopic: string | undefined,
  selectedPlatforms: TargetPlatform[],
  queryLogs: ExecutedQueryLog[]
): Promise<Omit<RawHarvestedItem, "evidenceCode">[]> {
  if (!isUsableApiKey(serperApiKey)) {
    return [];
  }

  const results: Omit<RawHarvestedItem, "evidenceCode">[] = [];
  const topic = customTopic?.trim();

  const plannedQueries: Array<{
    q: string;
    platform: TargetPlatform;
    evidenceClass: EvidenceClass;
    targetDomain: string;
  }> = [
    {
      q: topic
        ? `${pack.name} ${topic} forum OR complaint`
        : `${pack.name} ${pack.nativePainQueries[0] || "software complaint"}`,
      platform: "Web / SaaS",
      evidenceClass: "A",
      targetDomain: "google.serper.dev",
    },
    {
      q: `${pack.name} ${topic || "tax VAT compliance"} regulator government`,
      platform: "Web / SaaS",
      evidenceClass: "B",
      targetDomain: "google.serper.dev",
    },
    {
      q: `${pack.name} ${topic || "SME statistics"} official data`,
      platform: "Web / SaaS",
      evidenceClass: "C",
      targetDomain: "google.serper.dev",
    },
  ];

  if (selectedPlatforms.includes("Android")) {
    plannedQueries.push({
      q: `site:play.google.com/store/apps "${pack.name}" ${topic || "1 star crash bug complaint"}`,
      platform: "Android",
      evidenceClass: "A",
      targetDomain: "play.google.com",
    });
  }

  await Promise.all(
    plannedQueries.map(async (spec) => {
      let foundCount = 0;
      const serperInit: RequestInit = {
        method: "POST",
        headers: {
          "X-API-KEY": serperApiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          q: spec.q,
          gl: pack.gl,
          hl: pack.hl,
          num: 20,
        }),
      };
      type SerperPayload = {
        organic?: Array<{
          title?: string;
          link?: string;
          snippet?: string;
          date?: string;
        }>;
      };
      let payload: SerperPayload | null = null;
      const activeSession = getActiveFetchSession();
      if (activeSession) {
        payload = await activeSession.fetchJson<SerperPayload>(
          "https://google.serper.dev/search",
          serperInit,
          5500
        );
      } else {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5500);
        try {
          const res = await fetch("https://google.serper.dev/search", {
            ...serperInit,
            signal: controller.signal,
          });
          if (res.ok) {
            payload = (await res.json()) as SerperPayload;
          }
        } catch {
          // Logged below with 0 count
        } finally {
          clearTimeout(timer);
        }
      }

      for (const hit of payload?.organic ?? []) {
        if (!hit.link || !hit.title) continue;
        const excerpt = `${hit.title} — ${hit.snippet ?? ""}`.trim();
        results.push({
          platform: spec.platform,
          evidenceClass: spec.evidenceClass,
          themeSlug: deriveDynamicThemeSlug(excerpt, pack.code, customTopic),
          sourceUrl: hit.link,
          domainHost: extractHost(hit.link),
          publishedDate: hit.date ?? new Date().toISOString().slice(0, 10),
          nativeExcerpt: excerpt.slice(0, 420),
          englishTranslation: excerpt.slice(0, 420),
          hasHardForcingEvent: detectForcingEvent(excerpt),
        });
        foundCount++;
      }

      queryLogs.push({
        platform: spec.platform,
        evidenceClass: spec.evidenceClass,
        queryOrEndpoint: `POST https://google.serper.dev/search [gl=${pack.gl}, hl=${pack.hl}, num=20] q="${spec.q}"`,
        targetDomain: spec.targetDomain,
        resultsCount: foundCount,
        executedAt: new Date().toISOString(),
      });
    })
  );

  return results;
}

/**
 * 7B. Free Live Official Mobile Policy Feeds (Apple Developer & Android Developers Policy -> Class B)
 * + Product Hunt Public Feed (Web/SaaS -> Class D), per Master Sequence Framework §1.
 */
async function fetchLivePolicyAndProductHunt(
  pack: CountryPackSeed,
  selectedPlatforms: TargetPlatform[],
  queryLogs: ExecutedQueryLog[]
): Promise<Omit<RawHarvestedItem, "evidenceCode">[]> {
  const results: Omit<RawHarvestedItem, "evidenceCode">[] = [];

  const feeds: Array<{
    url: string;
    domain: string;
    platform: TargetPlatform;
    evidenceClass: EvidenceClass;
    limit: number;
  }> = [
    ...(selectedPlatforms.includes("iOS")
      ? [
          {
            url: "https://developer.apple.com/news/rss/news.rss",
            domain: "developer.apple.com",
            platform: "iOS" as TargetPlatform,
            evidenceClass: "B" as EvidenceClass,
            limit: 6,
          },
        ]
      : []),
    ...(selectedPlatforms.includes("Android")
      ? [
          {
            url: "https://android-developers.googleblog.com/feeds/posts/default?alt=rss",
            domain: "android-developers.googleblog.com",
            platform: "Android" as TargetPlatform,
            evidenceClass: "B" as EvidenceClass,
            limit: 6,
          },
        ]
      : []),
    {
      url: "https://www.producthunt.com/feed",
      domain: "producthunt.com",
      platform: "Web / SaaS" as TargetPlatform,
      evidenceClass: "D" as EvidenceClass,
      limit: 6,
    },
  ];

  await Promise.all(
    feeds.map(async (feed) => {
      const xml = await fetchTextWithTimeout(feed.url, 5000);
      let count = 0;
      if (xml) {
        const blocks =
          xml.match(/<item>[\s\S]*?<\/item>/g) ??
          xml.match(/<entry>[\s\S]*?<\/entry>/g) ??
          [];
        for (const block of blocks.slice(0, feed.limit)) {
          const titleRaw = block.match(/<title[^>]*>([\s\S]*?)<\/title>/)?.[1] ?? "";
          const linkMatch =
            block.match(/<link>([\s\S]*?)<\/link>/)?.[1] ??
            block.match(/<link[^>]+href="([^"]+)"/)?.[1] ??
            "";
          const pubRaw =
            block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] ??
            block.match(/<published>([\s\S]*?)<\/published>/)?.[1] ??
            block.match(/<updated>([\s\S]*?)<\/updated>/)?.[1] ??
            "";
          const descRaw =
            block.match(/<description>([\s\S]*?)<\/description>/)?.[1] ??
            block.match(/<content[^>]*>([\s\S]*?)<\/content>/)?.[1] ??
            "";

          const title = decodeHtmlOrXmlEntities(titleRaw);
          const link = decodeHtmlOrXmlEntities(linkMatch).trim();
          if (!title || !/^https?:\/\//i.test(link)) continue;
          const desc = decodeHtmlOrXmlEntities(descRaw);
          const excerpt = `[${feed.domain}] ${title}${
            desc && desc !== title ? ` — ${desc.slice(0, 180)}` : ""
          }`.slice(0, 420);
          const dateMs = Date.parse(pubRaw);

          results.push({
            platform: feed.platform,
            evidenceClass: feed.evidenceClass,
            themeSlug: deriveDynamicThemeSlug(excerpt, pack.code),
            sourceUrl: link,
            domainHost: feed.domain,
            publishedDate: !Number.isNaN(dateMs)
              ? new Date(dateMs).toISOString().slice(0, 10)
              : new Date().toISOString().slice(0, 10),
            nativeExcerpt: excerpt,
            englishTranslation: excerpt,
            hasHardForcingEvent: feed.evidenceClass === "B" || detectForcingEvent(excerpt),
          });
          count++;
        }
      }
      queryLogs.push({
        platform: feed.platform,
        evidenceClass: feed.evidenceClass,
        queryOrEndpoint: feed.url,
        targetDomain: feed.domain,
        resultsCount: count,
        executedAt: new Date().toISOString(),
      });
    })
  );

  return results;
}

/**
 * 7C. Comprehensive Free Framework Ecosystems:
 * - Mobile (Android & iOS): r/androidapps, r/ios, r/iphone, r/androiddev, r/iOSProgramming,
 *   XDA Forums, MacRumors Forums, Android Policy Center, Apple Review Guidelines,
 *   Apple Top Grossing Charts, Similarweb App Charts, Appfigures / Sensor Tower / AppFollow.
 * - Global Web / SaaS & Regulatory: Trustpilot, r/SaaS, r/startups, r/Entrepreneur, Indie Hackers,
 *   EUR-Lex (EU statutory), National NL statutory (Belastingdienst / RVO when NL), G2 / Capterra / AlternativeTo.
 */
async function fetchLiveFrameworkEcosystemPortals(
  pack: CountryPackSeed,
  selectedPlatforms: TargetPlatform[],
  customTopic: string | undefined,
  queryLogs: ExecutedQueryLog[]
): Promise<Omit<RawHarvestedItem, "evidenceCode">[]> {
  const results: Omit<RawHarvestedItem, "evidenceCode">[] = [];
  const topic = customTopic?.trim() || "";
  const cc = pack.appStoreCountryCode;
  const tasks: Promise<void>[] = [];

  // 1. Mobile XDA & MacRumors Live Forum RSS + Policy Center & Guidelines HTML Pages
  const directHtmlOrRss: Array<{
    url: string;
    domain: string;
    mode: "rss" | "policy_html";
    platform: TargetPlatform;
    evidenceClass: EvidenceClass;
    limit: number;
  }> = [
    ...(selectedPlatforms.includes("Android")
      ? [
          {
            url: "https://xdaforums.com/forums/-/index.rss",
            domain: "xdaforums.com",
            mode: "rss" as const,
            platform: "Android" as TargetPlatform,
            evidenceClass: "A" as EvidenceClass,
            limit: 6,
          },
          {
            url: "https://play.google/developer-content-policy/",
            domain: "play.google",
            mode: "policy_html" as const,
            platform: "Android" as TargetPlatform,
            evidenceClass: "B" as EvidenceClass,
            limit: 1,
          },
        ]
      : []),
    ...(selectedPlatforms.includes("iOS")
      ? [
          {
            url: "https://forums.macrumors.com/forums/-/index.rss",
            domain: "forums.macrumors.com",
            mode: "rss" as const,
            platform: "iOS" as TargetPlatform,
            evidenceClass: "A" as EvidenceClass,
            limit: 6,
          },
          {
            url: "https://developer.apple.com/app-store/review/guidelines/",
            domain: "developer.apple.com",
            mode: "policy_html" as const,
            platform: "iOS" as TargetPlatform,
            evidenceClass: "B" as EvidenceClass,
            limit: 1,
          },
        ]
      : []),
  ];

  for (const src of directHtmlOrRss) {
    tasks.push(
      (async () => {
        const body = await fetchTextWithTimeout(src.url, 5000);
        let count = 0;
        if (body) {
          if (src.mode === "rss") {
            const blocks = body.match(/<item>[\s\S]*?<\/item>/g) ?? [];
            const problemSignalRegex =
              /\b(bug|crash|issue|battery|sync|app|problem|error|freeze|broken|privacy|fail|subscription|alternative|login|payment|backup|storage|update)\b/i;
            const parsedForumItems = blocks
              .map((block) => {
                const titleRaw = block.match(/<title[^>]*>([\s\S]*?)<\/title>/)?.[1] ?? "";
                const linkRaw = block.match(/<link>([\s\S]*?)<\/link>/)?.[1] ?? "";
                const pubRaw = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] ?? "";
                const title = decodeHtmlOrXmlEntities(titleRaw);
                const link = decodeHtmlOrXmlEntities(linkRaw).trim();
                return { title, link, pubRaw };
              })
              .filter(
                (item) =>
                  item.title &&
                  isVerifiedPublicUrl(item.link) &&
                  !isNoisyOffTopicThread(item.title)
              );
            const prioritized = parsedForumItems.filter((item) =>
              problemSignalRegex.test(item.title)
            );
            const chosenForumItems = (prioritized.length >= 2 ? prioritized : parsedForumItems).slice(
              0,
              src.limit
            );

            for (const item of chosenForumItems) {
              const excerpt = `[${src.domain}] ${item.title}`.slice(0, 420);
              const dateMs = Date.parse(item.pubRaw);
              results.push({
                platform: src.platform,
                evidenceClass: src.evidenceClass,
                themeSlug: deriveDynamicThemeSlug(excerpt, pack.code, customTopic),
                sourceUrl: item.link,
                domainHost: src.domain,
                publishedDate: !Number.isNaN(dateMs)
                  ? new Date(dateMs).toISOString().slice(0, 10)
                  : new Date().toISOString().slice(0, 10),
                nativeExcerpt: excerpt,
                englishTranslation: excerpt,
                hasHardForcingEvent: detectForcingEvent(excerpt),
              });
              count++;
            }
          } else {
            const title = decodeHtmlOrXmlEntities(
              body.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? src.domain
            );
            const desc = decodeHtmlOrXmlEntities(
              body.match(/name="description"\s+content="([^"]+)"/i)?.[1] ??
                body.match(/content="([^"]+)"\s+name="description"/i)?.[1] ??
                "Official app store compliance, billing, privacy & SDK policy requirements"
            );
            const excerpt = `[Class B Policy Trigger · ${src.domain}] ${title} — ${desc}`.slice(0, 420);
            results.push({
              platform: src.platform,
              evidenceClass: "B",
              themeSlug: deriveDynamicThemeSlug(`${excerpt} compliance`, pack.code, customTopic),
              sourceUrl: src.url,
              domainHost: src.domain,
              publishedDate: new Date().toISOString().slice(0, 10),
              nativeExcerpt: excerpt,
              englishTranslation: excerpt,
              hasHardForcingEvent: true,
            });
            count = 1;
          }
        }
        queryLogs.push({
          platform: src.platform,
          evidenceClass: src.evidenceClass,
          queryOrEndpoint: src.url,
          targetDomain: src.domain,
          resultsCount: count,
          executedAt: new Date().toISOString(),
        });
      })()
    );
  }

  // 2. Apple Top Grossing iOS Storefront Chart (Class C IAP willingness-to-pay validation)
  if (selectedPlatforms.includes("iOS")) {
    tasks.push(
      (async () => {
        const grossUrl = `https://itunes.apple.com/${cc}/rss/topgrossingapplications/limit=8/json`;
        const json = await fetchJsonWithTimeout<{
          feed?: {
            entry?: Array<{
              "im:name"?: { label?: string };
              id?: { label?: string; attributes?: { "im:id"?: string } };
              category?: { attributes?: { label?: string } };
            }>;
          };
        }>(grossUrl, 5000);
        const entries = Array.isArray(json?.feed?.entry) ? json.feed.entry : [];
        let count = 0;
        for (const app of entries.slice(0, 5)) {
          const id = app.id?.attributes?.["im:id"];
          const name = app["im:name"]?.label;
          if (!id || !name) continue;
          const cat = app.category?.attributes?.label ?? "Apps";
          const excerpt = `[Class C Top Grossing ${pack.code} Chart] ${name} (${cat}) validates active In-App Purchase / subscription WTP on iOS in ${pack.name}.`.slice(
            0,
            420
          );
          results.push({
            platform: "iOS",
            evidenceClass: "C",
            themeSlug: deriveDynamicThemeSlug(excerpt, pack.code, customTopic),
            sourceUrl: `https://apps.apple.com/${cc}/app/id${id}`,
            domainHost: "apps.apple.com",
            publishedDate: new Date().toISOString().slice(0, 10),
            nativeExcerpt: excerpt,
            englishTranslation: excerpt,
            hasHardForcingEvent: false,
          });
          count++;
        }
        queryLogs.push({
          platform: "iOS",
          evidenceClass: "C",
          queryOrEndpoint: grossUrl,
          targetDomain: "itunes.apple.com/rss/topgrossingapplications",
          resultsCount: count,
          executedAt: new Date().toISOString(),
        });
      })()
    );
  }

  // 3. Targeted Site-Scoped Google News RSS Queries (Zero Rate Limits, 100% Live)
  const euCountries = new Set([
    "NL", "DE", "FR", "IE", "SE", "DK",
    "ES", "IT", "PT", "PL", "AT", "BE",
  ]);
  const siteQueries: Array<{
    q: string;
    targetDomain: string;
    platform: TargetPlatform;
    evidenceClass: EvidenceClass;
    forceEvent: boolean;
    limit: number;
  }> = [
    ...(selectedPlatforms.includes("Android")
      ? [
          {
            q: `(site:reddit.com/r/androidapps OR site:reddit.com/r/androiddev) ${topic || '"app alternative" OR annoying OR subscription'}`,
            targetDomain: "reddit.com/r/androidapps+androiddev",
            platform: "Android" as TargetPlatform,
            evidenceClass: "A" as EvidenceClass,
            forceEvent: false,
            limit: 4,
          },
        ]
      : []),
    ...(selectedPlatforms.includes("iOS")
      ? [
          {
            q: `(site:reddit.com/r/ios OR site:reddit.com/r/iphone OR site:reddit.com/r/iOSProgramming) ${topic || '"app alternative" OR annoying OR subscription'}`,
            targetDomain: "reddit.com/r/ios+iphone+iOSProgramming",
            platform: "iOS" as TargetPlatform,
            evidenceClass: "A" as EvidenceClass,
            forceEvent: false,
            limit: 4,
          },
        ]
      : []),
    ...(selectedPlatforms.includes("Android") || selectedPlatforms.includes("iOS")
      ? [
          {
            q: `site:similarweb.com "${pack.name}" OR "top apps"`,
            targetDomain: "similarweb.com",
            platform: (selectedPlatforms.includes("Android") ? "Android" : "iOS") as TargetPlatform,
            evidenceClass: "C" as EvidenceClass,
            forceEvent: false,
            limit: 3,
          },
          {
            q: `(site:appfigures.com OR site:sensortower.com OR site:appfollow.io) ${topic || "app subscription OR downloads OR revenue"}`,
            targetDomain: "appfigures.com / sensortower.com / appfollow.io",
            platform: (selectedPlatforms.includes("iOS") ? "iOS" : "Android") as TargetPlatform,
            evidenceClass: "D" as EvidenceClass,
            forceEvent: false,
            limit: 4,
          },
        ]
      : []),
    ...(selectedPlatforms.includes("Web / SaaS")
      ? [
          {
            q: `(site:reddit.com/r/SaaS OR site:reddit.com/r/startups OR site:reddit.com/r/Entrepreneur) ${topic || `"${pack.name}" OR workflow OR spreadsheet OR billing`}`,
            targetDomain: "reddit.com/r/SaaS+startups+Entrepreneur",
            platform: "Web / SaaS" as TargetPlatform,
            evidenceClass: "A" as EvidenceClass,
            forceEvent: false,
            limit: 4,
          },
          {
            q: `site:trustpilot.com ${topic || `"${pack.name}" OR software OR subscription OR cancel`}`,
            targetDomain: "trustpilot.com",
            platform: "Web / SaaS" as TargetPlatform,
            evidenceClass: "A" as EvidenceClass,
            forceEvent: false,
            limit: 4,
          },
          {
            q: `site:indiehackers.com ${topic || "saas OR spreadsheet OR bottleneck OR pricing"}`,
            targetDomain: "indiehackers.com",
            platform: "Web / SaaS" as TargetPlatform,
            evidenceClass: "A" as EvidenceClass,
            forceEvent: false,
            limit: 4,
          },
          {
            q: `(site:g2.com OR site:capterra.com OR site:alternativeto.net) ${topic || "alternative OR pricing OR review"}`,
            targetDomain: "g2.com / capterra.com / alternativeto.net",
            platform: "Web / SaaS" as TargetPlatform,
            evidenceClass: "D" as EvidenceClass,
            forceEvent: false,
            limit: 5,
          },
          ...(euCountries.has(pack.code)
            ? [
                {
                  q: `site:eur-lex.europa.eu ${topic || "regulation OR directive OR compliance OR digital"}`,
                  targetDomain: "eur-lex.europa.eu",
                  platform: "Web / SaaS" as TargetPlatform,
                  evidenceClass: "B" as EvidenceClass,
                  forceEvent: true,
                  limit: 4,
                },
              ]
            : []),
        ]
      : []),
  ];

  for (const spec of siteQueries) {
    tasks.push(
      (async () => {
        const glUpper = pack.gl.toUpperCase();
        const endpoint = `https://news.google.com/rss/search?q=${encodeURIComponent(
          spec.q
        )}&hl=en&gl=${glUpper}&ceid=${glUpper}:en`;
        const xml = await fetchTextWithTimeout(endpoint, 7000);
        let count = 0;
        if (xml) {
          for (const item of parseGoogleNewsRssItems(xml, spec.limit)) {
            const excerpt = `[${spec.targetDomain}] ${item.title}`.slice(0, 420);
            results.push({
              platform: spec.platform,
              evidenceClass: spec.evidenceClass,
              themeSlug: deriveDynamicThemeSlug(excerpt, pack.code, customTopic),
              sourceUrl: item.link,
              domainHost: item.dynamicHost || spec.targetDomain.split(" ")[0],
              publishedDate: item.publishedDate,
              nativeExcerpt: excerpt,
              englishTranslation: excerpt,
              hasHardForcingEvent: spec.forceEvent || detectForcingEvent(excerpt),
            });
            count++;
          }
        }
        queryLogs.push({
          platform: spec.platform,
          evidenceClass: spec.evidenceClass,
          queryOrEndpoint: endpoint,
          targetDomain: spec.targetDomain,
          resultsCount: count,
          executedAt: new Date().toISOString(),
        });
      })()
    );
  }

  await Promise.all(tasks);
  return results;
}

/**
 * Interleaves Class A, Class B, Class C, and Class D live items, removes duplicate complaints,
 * and enforces the Master Sequence single-domain dominance cap (< 35%) across the dataset.
 */
function balanceClassesAndCap(
  allItems: Omit<RawHarvestedItem, "evidenceCode">[],
  selectedPlatforms: TargetPlatform[],
  maxItems = 200
): Omit<RawHarvestedItem, "evidenceCode">[] {
  const seenUrls = new Set<string>();
  const seenExcerptKeys = new Set<string>();
  const buckets: Record<"A" | "B" | "C" | "D", Omit<RawHarvestedItem, "evidenceCode">[]> = {
    A: [],
    B: [],
    C: [],
    D: [],
  };

  for (const item of allItems) {
    if (!item.sourceUrl || !isVerifiedPublicUrl(item.sourceUrl) || seenUrls.has(item.sourceUrl)) continue;
    if (!selectedPlatforms.includes(item.platform)) continue;
    if (isNoisyOffTopicThread(item.englishTranslation)) continue;
    const excerptKey = item.englishTranslation
      .toLowerCase()
      .replace(/[^a-z0-9\u3040-\u30ff\u4e00-\u9faf]+/g, "")
      .slice(0, 56);
    if (excerptKey.length > 18 && seenExcerptKeys.has(excerptKey)) continue;
    seenUrls.add(item.sourceUrl);
    if (excerptKey.length > 18) seenExcerptKeys.add(excerptKey);
    buckets[item.evidenceClass].push(item);
  }

  // Reserve balanced Class A, B, C, D targets (Master Sequence: A ~40%+, B ~20%, C ~15%, D ~15%)
  const reservedB = buckets.B.slice(0, 45);
  const reservedC = buckets.C.slice(0, 35);
  const reservedD = buckets.D.slice(0, 25);
  const remainingQuota = Math.max(0, maxItems - reservedB.length - reservedC.length - reservedD.length);
  const reservedA = buckets.A.slice(0, remainingQuota);

  const ordered = [
    ...reservedA,
    ...reservedB,
    ...reservedC,
    ...reservedD,
    ...buckets.B.slice(45),
    ...buckets.C.slice(35),
    ...buckets.D.slice(25),
    ...buckets.A.slice(remainingQuota),
  ];

  // Enforce Phase 1 Guardrail: Single-domain dominance < 35% whenever >= 4 distinct domains exist
  const totalUniqueDomains = new Set(ordered.map((i) => i.domainHost)).size;
  const maxPerDomain =
    totalUniqueDomains >= 4
      ? Math.max(8, Math.floor(Math.min(ordered.length, maxItems) * 0.32))
      : maxItems;

  const domainCounts = new Map<string, number>();
  const capped: Omit<RawHarvestedItem, "evidenceCode">[] = [];
  for (const item of ordered) {
    if (capped.length >= maxItems) break;
    const cnt = domainCounts.get(item.domainHost) ?? 0;
    if (cnt >= maxPerDomain) continue;
    domainCounts.set(item.domainHost, cnt + 1);
    capped.push(item);
  }

  return capped;
}

/**
 * Main LIVE-ONLY FREE PUBLIC HARVESTER.
 * Executes parallel live searches across free public websites for ANY selected country:
 * - Class A: Reddit/PullPush, StackExchange, Hacker News, GitHub, Google Play Store, Apple App Store Search/RSS, F-Droid
 * - Class B: National Tax/Regulatory portals via geo-locked News RSS & Serper
 * - Class C: World Bank Open Data API v2, National Stats domains (`cbs.nl`, `ons.gov.uk`, `census.gov`, etc.), Localized Wikipedia
 * Metrics and parameters remain identical across all countries.
 */
/**
 * Free Live Academic & Scholarly Research (OpenAlex 250M+ peer-reviewed works + arXiv CS/AI preprints).
 * Provides real citable DOI / arXiv Class C research evidence for university students & researchers
 * without scraping CAPTCHA-gated Google Scholar directly.
 */
async function fetchLiveAcademicResearch(
  pack: CountryPackSeed,
  customTopic: string | undefined,
  queryLogs: ExecutedQueryLog[]
): Promise<Omit<RawHarvestedItem, "evidenceCode">[]> {
  const results: Omit<RawHarvestedItem, "evidenceCode">[] = [];
  const topic = customTopic?.trim();
  const queryText = topic ? `${topic} ${pack.name}` : `${pack.name} SaaS SME digital workflow`;
  const openAlexUrl = `https://api.openalex.org/works?search=${encodeURIComponent(
    queryText
  )}&sort=cited_by_count:desc&per-page=5&select=id,display_name,publication_year,cited_by_count,doi,primary_location`;
  const arxivUrl = `https://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(
    topic || "software automation compliance"
  )}&sortBy=submittedDate&sortOrder=descending&max_results=4`;

  const [oaJson, arxivXml] = await Promise.all([
    fetchJsonWithTimeout<{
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
      }>;
    }>(openAlexUrl, 5000),
    fetchTextWithTimeout(arxivUrl, 5000),
  ]);

  let oaCount = 0;
  for (const w of oaJson?.results ?? []) {
    const title = w.display_name?.trim();
    if (!title) continue;
    const landing = w.primary_location?.landing_page_url;
    const url =
      (landing && /^https?:\/\//i.test(landing) ? landing : null) ||
      (w.doi && /^https?:\/\//i.test(w.doi) ? w.doi : null) ||
      (w.id && /^https?:\/\//i.test(w.id) ? w.id : null);
    if (!url) continue;
    const venue = w.primary_location?.source?.display_name?.trim() || "OpenAlex";
    const yearStr = w.publication_year ? String(w.publication_year) : new Date().toISOString().slice(0, 4);
    const cites = typeof w.cited_by_count === "number" ? `${w.cited_by_count} citations` : "peer-reviewed";
    const excerpt = `[Academic · ${venue} (${yearStr}, ${cites})] ${title}`.slice(0, 420);
    results.push({
      platform: "Web / SaaS",
      evidenceClass: "C",
      themeSlug: deriveDynamicThemeSlug(excerpt, pack.code, customTopic),
      sourceUrl: url,
      domainHost: extractHost(url),
      publishedDate: `${yearStr}-01-01`,
      nativeExcerpt: excerpt,
      englishTranslation: excerpt,
      hasHardForcingEvent: detectForcingEvent(excerpt),
    });
    oaCount++;
  }
  queryLogs.push({
    platform: "Web / SaaS",
    evidenceClass: "C",
    queryOrEndpoint: openAlexUrl,
    targetDomain: "api.openalex.org",
    resultsCount: oaCount,
    executedAt: new Date().toISOString(),
  });

  let arxivCount = 0;
  if (arxivXml) {
    const entries = arxivXml.match(/<entry>[\s\S]*?<\/entry>/g) ?? [];
    for (const entry of entries.slice(0, 4)) {
      const titleRaw = entry.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "";
      const title = decodeHtmlOrXmlEntities(titleRaw);
      const idUrl = entry.match(/<id>([\s\S]*?)<\/id>/)?.[1]?.trim() ?? "";
      const pubRaw = entry.match(/<published>([\s\S]*?)<\/published>/)?.[1] ?? "";
      if (!title || !/^https?:\/\//i.test(idUrl)) continue;
      const pubDate = /^\d{4}-\d{2}-\d{2}/.test(pubRaw)
        ? pubRaw.slice(0, 10)
        : new Date().toISOString().slice(0, 10);
      const excerpt = `[Academic · arXiv Preprint (${pubDate})] ${title}`.slice(0, 420);
      results.push({
        platform: "Web / SaaS",
        evidenceClass: "C",
        themeSlug: deriveDynamicThemeSlug(excerpt, pack.code, customTopic),
        sourceUrl: idUrl,
        domainHost: "arxiv.org",
        publishedDate: pubDate,
        nativeExcerpt: excerpt,
        englishTranslation: excerpt,
        hasHardForcingEvent: detectForcingEvent(excerpt),
      });
      arxivCount++;
    }
  }
  queryLogs.push({
    platform: "Web / SaaS",
    evidenceClass: "C",
    queryOrEndpoint: arxivUrl,
    targetDomain: "export.arxiv.org",
    resultsCount: arxivCount,
    executedAt: new Date().toISOString(),
  });

  return results;
}

export async function harvestCountryEvidence(options: {
  countryCode: string;
  platforms: TargetPlatform[];
  customTopic?: string;
  serperApiKey?: string;
}): Promise<HarvestResult> {
  const pack = resolveDynamicCountryPack(options.countryCode);
  const selectedPlatforms: TargetPlatform[] =
    options.platforms.length > 0 ? options.platforms : ["Web / SaaS", "Android", "iOS"];

  const queryLogs: ExecutedQueryLog[] = [];
  const serperEnabled = isUsableApiKey(options.serperApiKey);
  const workersMode = isCloudflareWorkersRuntime();
  const fetchSession = createFetchSession({
    maxRequests: workersMode ? 34 : 80,
    maxConcurrent: workersMode ? 5 : 6,
  });

  const {
    liveStep1AndMacro,
    liveSerper,
    liveReddit,
    liveApple,
    liveAndroid,
    liveTechForums,
    liveNewsAndGov,
    liveOpenData,
    liveAcademic,
    livePolicyAndPh,
    liveFrameworkEcosystem,
  } = await runWithFetchSession(fetchSession, async () => {
    // Wave 1 (~14 subrequests): High-signal Class A, B, C & D core APIs + OpenAlex/arXiv academic papers
    const [serperRes, openDataRes, academicRes, newsGovRes, techForumsRes] = await Promise.all([
      fetchLiveSerperResults(pack, options.serperApiKey, options.customTopic, selectedPlatforms, queryLogs),
      fetchLiveOpenDataStats(pack, options.customTopic, queryLogs),
      fetchLiveAcademicResearch(pack, options.customTopic, queryLogs),
      fetchLiveCountryNewsAndGovPortals(pack, options.customTopic, queryLogs),
      fetchLiveTechForums(pack, options.customTopic, selectedPlatforms, queryLogs),
    ]);

    // Wave 2 (~11 subrequests): Live mobile storefronts & community discussions
    const [redditRes, appleRes, androidRes] = await Promise.all([
      fetchLiveRedditAndPullPush(pack, options.customTopic, selectedPlatforms, queryLogs),
      selectedPlatforms.includes("iOS")
        ? fetchLiveAppleReviews(pack, options.customTopic, queryLogs)
        : Promise.resolve([]),
      selectedPlatforms.includes("Android")
        ? fetchLiveAndroidStores(pack, options.customTopic, queryLogs)
        : Promise.resolve({ playItems: [], fdroidItems: [] }),
    ]);

    // Wave 3 (remaining budget up to Workers cap): Step 1 portals, policy feeds & review directories
    const [policyRes, step1Res, frameworkRes] = await Promise.all([
      fetchLivePolicyAndProductHunt(pack, selectedPlatforms, queryLogs),
      fetchLiveStep1PortalsAndMacroContext(pack, selectedPlatforms, options.customTopic, queryLogs),
      fetchLiveFrameworkEcosystemPortals(pack, selectedPlatforms, options.customTopic, queryLogs),
    ]);

    return {
      liveStep1AndMacro: step1Res,
      liveSerper: serperRes,
      liveReddit: redditRes,
      liveApple: appleRes,
      liveAndroid: androidRes,
      liveTechForums: techForumsRes,
      liveNewsAndGov: newsGovRes,
      liveOpenData: openDataRes,
      liveAcademic: academicRes,
      livePolicyAndPh: policyRes,
      liveFrameworkEcosystem: frameworkRes,
    };
  });

  const balanced = balanceClassesAndCap(
    [
      ...liveStep1AndMacro,
      ...liveFrameworkEcosystem,
      ...liveSerper,
      ...liveReddit,
      ...liveApple,
      ...liveAndroid.playItems,
      ...liveAndroid.fdroidItems,
      ...liveTechForums.seItems,
      ...liveTechForums.hnItems,
      ...liveTechForums.ghItems,
      ...liveNewsAndGov,
      ...liveOpenData,
      ...liveAcademic,
      ...livePolicyAndPh,
    ],
    selectedPlatforms,
    220
  );

  const finalItems: RawHarvestedItem[] = balanced.map((item, index) => ({
    ...item,
    evidenceCode: `EVD-${String(index + 1).padStart(3, "0")}`,
  }));

  const classCounts: Record<"A" | "B" | "C" | "D", number> = { A: 0, B: 0, C: 0, D: 0 };
  for (const item of finalItems) {
    classCounts[item.evidenceClass]++;
  }

  const fetchDiagnostics = fetchSession.summarizeFailures();
  if (finalItems.length === 0) {
    console.warn("[countryHarvester] 0 live items collected", {
      countryCode: pack.code,
      workersMode,
      stats: fetchSession.getStats(),
    });
  }

  return {
    countryPack: pack,
    items: finalItems,
    queryLogs,
    liveSourceStats: {
      serperHits: liveSerper.length,
      redditHits: liveReddit.length,
      appleRssHits: liveApple.length,
      playStoreHits: liveAndroid.playItems.length,
      fdroidHits: liveAndroid.fdroidItems.length,
      googleNewsHits: liveNewsAndGov.length + liveStep1AndMacro.length,
      hackerNewsHits: liveTechForums.hnItems.length,
      stackExchangeHits: liveTechForums.seItems.length,
      githubHits: liveTechForums.ghItems.length,
      openDataHits: liveOpenData.length,
      classCounts,
      totalLiveFetched: finalItems.length,
      queriesExecuted: queryLogs.length,
      serperEnabled,
    },
    fetchDiagnostics,
  };
}
