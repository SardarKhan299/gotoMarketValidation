import { COUNTRY_PACK_SEEDS } from "@/db/seedCountryPacks";
import type { EvaluatedCandidate } from "@/lib/engine/evaluateBatch";
import type { ExecutedQueryLog, TargetPlatform } from "@/lib/harvester/countryHarvester";
import {
  createFetchSession,
  getActiveFetchSession,
  isCloudflareWorkersRuntime,
  runWithFetchSession,
} from "@/lib/harvester/workersFetch";

export interface CompetitorAuditRecord {
  themeSlug: string;
  incumbentName: string;
  platform: TargetPlatform;
  pricingModel: string;
  verifiedWeakness: string;
  competitorUrl: string;
  reviewSourceUrl: string;
}

const REQUEST_HEADERS = {
  "User-Agent": "gtm-validation-engine/2.0 (Live Competitor Research)",
  Accept: "application/json",
};

function isUsableApiKey(val: string | undefined): val is string {
  if (!val) return false;
  const trimmed = val.trim();
  return (
    trimmed.length > 12 &&
    !trimmed.startsWith("your_") &&
    !trimmed.includes("placeholder") &&
    !trimmed.includes("demo")
  );
}

async function fetchTextSafe(url: string, init?: RequestInit, timeoutMs = 5000): Promise<string | null> {
  const mergedInit: RequestInit = {
    ...init,
    headers: { ...REQUEST_HEADERS, ...(init?.headers ?? {}) },
  };
  const session = getActiveFetchSession();
  if (session) {
    return session.fetchText(url, mergedInit, timeoutMs);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...mergedInit, signal: controller.signal });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchJsonSafe<T>(url: string, init?: RequestInit, timeoutMs = 5000): Promise<T | null> {
  const mergedInit: RequestInit = {
    ...init,
    headers: { ...REQUEST_HEADERS, ...(init?.headers ?? {}) },
  };
  const session = getActiveFetchSession();
  if (session) {
    return session.fetchJson<T>(url, mergedInit, timeoutMs);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...mergedInit, signal: controller.signal });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function buildSearchTerms(themeSlug: string, countryName: string): string {
  const words = themeSlug
    .replace(/^[a-z]{2}-/, "")
    .split("-")
    .filter((w) => w.length > 2 && !["live", "signal", "workflow", "gap"].includes(w))
    .slice(0, 3)
    .join(" ");
  return words || `${countryName} business compliance`;
}

/**
 * Runs LIVE Class D competitive intelligence searches on the fly for each Top-5 candidate:
 * 1. Live Apple iTunes Software Search for country-local mobile/SaaS competitors
 * 2. Live Hacker News Algolia Search for SaaS alternatives & buyer complaints
 * 3. Live GitHub Repository Search for open-source/developer alternatives
 * 4. Live Google Serper Search (G2 / Capterra / AlternativeTo) when SERPER_API_KEY is configured
 * Zero pre-calculated competitor registries or synthetic URLs.
 */
export async function harvestCompetitorsForTop5(options: {
  countryCode: string;
  countryName: string;
  top5Candidates: EvaluatedCandidate[];
  serperApiKey?: string;
}): Promise<{
  auditsByTheme: Record<string, CompetitorAuditRecord[]>;
  competitorQueryLogs: ExecutedQueryLog[];
}> {
  const auditsByTheme: Record<string, CompetitorAuditRecord[]> = {};
  const competitorQueryLogs: ExecutedQueryLog[] = [];
  const pack = COUNTRY_PACK_SEEDS[options.countryCode.toUpperCase()];
  const appStoreCc = pack?.appStoreCountryCode ?? options.countryCode.toLowerCase();
  const workersMode = isCloudflareWorkersRuntime();
  const compSession = createFetchSession({
    maxRequests: workersMode ? 10 : 35,
    maxConcurrent: 4,
  });

  await runWithFetchSession(compSession, async () => {
    await Promise.all(
      options.top5Candidates.map(async (candidate) => {
        const keywords = buildSearchTerms(candidate.themeSlug, options.countryName);
        const records: CompetitorAuditRecord[] = [];
        const seenUrls = new Set<string>();

        const itunesUrl = `https://itunes.apple.com/search?term=${encodeURIComponent(
          keywords
        )}&country=${appStoreCc}&entity=software&limit=3`;
        const playUrl = `https://play.google.com/store/search?q=${encodeURIComponent(
          keywords
        )}&c=apps&gl=${pack?.gl ?? options.countryCode.toLowerCase()}&hl=${pack?.hl ?? "en"}`;
        const fdroidUrl = `https://search.f-droid.org/api/search_apps?q=${encodeURIComponent(keywords)}`;
        const hnUrl = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(
          `${keywords} alternative`
        )}&tags=story&hitsPerPage=3`;
        const ghUrl = `https://api.github.com/search/repositories?q=${encodeURIComponent(
          keywords
        )}&sort=stars&per_page=2`;

        const wantIos = candidate.platforms.includes("iOS");
        const wantAndroid = candidate.platforms.includes("Android");
        const [itunesData, playHtml, fdroidData, hnData, ghData] = await Promise.all([
          !workersMode || wantIos
            ? fetchJsonSafe<{
                results?: Array<{
                  trackName?: string;
                  formattedPrice?: string;
                  averageUserRating?: number;
                  userRatingCount?: number;
                  trackViewUrl?: string;
                  sellerUrl?: string;
                }>;
              }>(itunesUrl)
            : Promise.resolve(null),
          !workersMode ? fetchTextSafe(playUrl, undefined, 4500) : Promise.resolve(null),
          !workersMode || wantAndroid
            ? fetchJsonSafe<{
                apps?: Array<{ name?: string; summary?: string; url?: string }>;
              }>(fdroidUrl)
            : Promise.resolve(null),
          fetchJsonSafe<{
            hits?: Array<{
              objectID?: string;
              title?: string;
              url?: string;
              points?: number;
              num_comments?: number;
            }>;
          }>(hnUrl),
          !workersMode
            ? fetchJsonSafe<{
                items?: Array<{
                  full_name?: string;
                  description?: string;
                  html_url?: string;
                  stargazers_count?: number;
                }>;
              }>(ghUrl)
            : Promise.resolve(null),
        ]);

      const playPkgIds = playHtml
        ? Array.from(
            new Set(
              [...playHtml.matchAll(/\/store\/apps\/details\?id=([a-zA-Z0-9._]+)/g)].map(
                (m) => m[1]
              )
            )
          ).slice(0, 2)
        : [];
      for (const pkgId of playPkgIds) {
        const appUrl = `https://play.google.com/store/apps/details?id=${pkgId}&gl=${
          pack?.gl ?? options.countryCode.toLowerCase()
        }&hl=${pack?.hl ?? "en"}`;
        if (seenUrls.has(appUrl)) continue;
        seenUrls.add(appUrl);
        records.push({
          themeSlug: candidate.themeSlug,
          incumbentName: pkgId,
          platform: "Android",
          pricingModel: "Freemium / Google Play",
          verifiedWeakness: `Live Google Play Android app matching "${keywords}" in ${options.countryCode}. Check 1–2★ storefront reviews for localization gaps.`,
          competitorUrl: appUrl,
          reviewSourceUrl: appUrl,
        });
      }
      competitorQueryLogs.push({
        platform: "Android",
        evidenceClass: "D",
        queryOrEndpoint: playUrl,
        targetDomain: "play.google.com",
        resultsCount: playPkgIds.length,
        executedAt: new Date().toISOString(),
      });

      let fdCount = 0;
      for (const fdApp of (fdroidData?.apps ?? []).slice(0, 2)) {
        if (!fdApp.name || !fdApp.url || seenUrls.has(fdApp.url)) continue;
        seenUrls.add(fdApp.url);
        records.push({
          themeSlug: candidate.themeSlug,
          incumbentName: fdApp.name,
          platform: "Android",
          pricingModel: "Free Open-Source (F-Droid)",
          verifiedWeakness: (fdApp.summary ?? `Free Android alternative for ${keywords}`).slice(0, 180),
          competitorUrl: fdApp.url,
          reviewSourceUrl: fdApp.url,
        });
        fdCount++;
      }
      competitorQueryLogs.push({
        platform: "Android",
        evidenceClass: "D",
        queryOrEndpoint: fdroidUrl,
        targetDomain: "search.f-droid.org",
        resultsCount: fdCount,
        executedAt: new Date().toISOString(),
      });

      for (const app of itunesData?.results ?? []) {
        if (!app.trackName || !app.trackViewUrl || seenUrls.has(app.trackViewUrl)) continue;
        seenUrls.add(app.trackViewUrl);
        records.push({
          themeSlug: candidate.themeSlug,
          incumbentName: app.trackName,
          platform: "iOS",
          pricingModel: app.formattedPrice || "Freemium / In-App",
          verifiedWeakness: `Live ${appStoreCc.toUpperCase()} App Store rating ${
            app.averageUserRating ? app.averageUserRating.toFixed(1) : "N/A"
          }★ (${app.userRatingCount ?? 0} reviews) for "${keywords}".`,
          competitorUrl: app.sellerUrl && /^https?:\/\//i.test(app.sellerUrl) ? app.sellerUrl : app.trackViewUrl,
          reviewSourceUrl: app.trackViewUrl,
        });
      }

      competitorQueryLogs.push({
        platform: "iOS",
        evidenceClass: "D",
        queryOrEndpoint: itunesUrl,
        targetDomain: "itunes.apple.com/search",
        resultsCount: itunesData?.results?.length ?? 0,
        executedAt: new Date().toISOString(),
      });

      for (const hit of hnData?.hits ?? []) {
        if (!hit.title || !hit.objectID) continue;
        const threadUrl = `https://news.ycombinator.com/item?id=${hit.objectID}`;
        const extUrl = hit.url && /^https?:\/\//i.test(hit.url) ? hit.url : threadUrl;
        if (seenUrls.has(threadUrl)) continue;
        seenUrls.add(threadUrl);
        records.push({
          themeSlug: candidate.themeSlug,
          incumbentName: hit.title.slice(0, 64),
          platform: "Web / SaaS",
          pricingModel: "Live Community Thread",
          verifiedWeakness: `HN discussion (${hit.points ?? 0} pts, ${hit.num_comments ?? 0} comments) covering alternatives/friction for "${keywords}".`,
          competitorUrl: extUrl,
          reviewSourceUrl: threadUrl,
        });
      }

      competitorQueryLogs.push({
        platform: "Web / SaaS",
        evidenceClass: "D",
        queryOrEndpoint: hnUrl,
        targetDomain: "hn.algolia.com",
        resultsCount: hnData?.hits?.length ?? 0,
        executedAt: new Date().toISOString(),
      });

      for (const repo of ghData?.items ?? []) {
        if (!repo.full_name || !repo.html_url || seenUrls.has(repo.html_url)) continue;
        seenUrls.add(repo.html_url);
        records.push({
          themeSlug: candidate.themeSlug,
          incumbentName: repo.full_name,
          platform: "Web / SaaS",
          pricingModel: "Open Source / Self-Hosted",
          verifiedWeakness: `${(repo.description ?? "Open-source alternative").slice(0, 140)} (${repo.stargazers_count ?? 0}★ on GitHub).`,
          competitorUrl: repo.html_url,
          reviewSourceUrl: `${repo.html_url}/issues`,
        });
      }

      competitorQueryLogs.push({
        platform: "Web / SaaS",
        evidenceClass: "D",
        queryOrEndpoint: ghUrl,
        targetDomain: "api.github.com",
        resultsCount: ghData?.items?.length ?? 0,
        executedAt: new Date().toISOString(),
      });

      // Free Live G2 / Capterra / AlternativeTo / Trustpilot & Appfigures / Sensor Tower / AppFollow Class D discovery
      const freeReviewFeeds: Array<{
        q: string;
        targetDomain: string;
        platform: TargetPlatform;
        pricingModel: string;
      }> = [
        {
          q: `(site:g2.com OR site:capterra.com OR site:alternativeto.net OR site:trustpilot.com) ${keywords}`,
          targetDomain: "g2.com / capterra.com / alternativeto.net / trustpilot.com",
          platform: "Web / SaaS",
          pricingModel: "Live Review & Pricing Directory",
        },
        {
          q: `(site:appfigures.com OR site:sensortower.com OR site:appfollow.io) ${keywords}`,
          targetDomain: "appfigures.com / sensortower.com / appfollow.io",
          platform: candidate.platforms.includes("iOS") ? "iOS" : "Android",
          pricingModel: "App Intelligence & IAP Metadata",
        },
      ];

      await Promise.all(
        (workersMode ? [] : freeReviewFeeds).map(async (feed) => {
          const glCode = pack?.gl ?? options.countryCode.toLowerCase();
          const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(
            feed.q
          )}&hl=en&gl=${glCode}&ceid=${glCode}:en`;
          let feedCount = 0;
          const xml = await fetchTextSafe(rssUrl, undefined, 4500);
          if (xml) {
            const blocks = xml.match(/<item>[\s\S]*?<\/item>/g) ?? [];
            for (const blk of blocks.slice(0, 2)) {
              const title = (blk.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "")
                .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
                .replace(/<[^>]+>/g, "")
                .trim();
              const link = (blk.match(/<link>([\s\S]*?)<\/link>/)?.[1] ?? "").trim();
              const pubName = (blk.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1] ?? "")
                .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
                .trim();
              if (!title || !/^https?:\/\//i.test(link) || seenUrls.has(link)) continue;
              seenUrls.add(link);
              records.push({
                themeSlug: candidate.themeSlug,
                incumbentName: (pubName || title).slice(0, 68),
                platform: feed.platform,
                pricingModel: feed.pricingModel,
                verifiedWeakness: title.slice(0, 210),
                competitorUrl: link,
                reviewSourceUrl: link,
              });
              feedCount++;
            }
          }
          competitorQueryLogs.push({
            platform: feed.platform,
            evidenceClass: "D",
            queryOrEndpoint: rssUrl,
            targetDomain: feed.targetDomain,
            resultsCount: feedCount,
            executedAt: new Date().toISOString(),
          });
        })
      );

      // Live Google Serper competitor reviews (G2 / Capterra / AlternativeTo) when key is set
      if (isUsableApiKey(options.serperApiKey)) {
        const serperQ = `(site:g2.com OR site:capterra.com OR site:alternativeto.net) ${keywords} ${options.countryName}`;
        const serperData = await fetchJsonSafe<{
          organic?: Array<{ title?: string; link?: string; snippet?: string }>;
        }>("https://google.serper.dev/search", {
          method: "POST",
          headers: {
            "X-API-KEY": options.serperApiKey,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            q: serperQ,
            gl: pack?.gl ?? options.countryCode.toLowerCase(),
            hl: pack?.hl ?? "en",
            num: 5,
          }),
        });

        let serperCount = 0;
        for (const hit of serperData?.organic ?? []) {
          if (!hit.title || !hit.link || seenUrls.has(hit.link)) continue;
          seenUrls.add(hit.link);
          records.push({
            themeSlug: candidate.themeSlug,
            incumbentName: hit.title.slice(0, 72),
            platform: "Web / SaaS",
            pricingModel: "Live SERP Pricing / Review",
            verifiedWeakness: (hit.snippet ?? `Live review snippet for ${keywords}`).slice(0, 220),
            competitorUrl: hit.link,
            reviewSourceUrl: hit.link,
          });
          serperCount++;
        }

        competitorQueryLogs.push({
          platform: "Web / SaaS",
          evidenceClass: "D",
          queryOrEndpoint: `POST https://google.serper.dev/search q="${serperQ}"`,
          targetDomain: "g2.com / capterra.com / alternativeto.net",
          resultsCount: serperCount,
          executedAt: new Date().toISOString(),
        });
      }

        auditsByTheme[candidate.themeSlug] = records;
      })
    );
  });

  return {
    auditsByTheme,
    competitorQueryLogs,
  };
}
