import test from "node:test";
import assert from "node:assert/strict";
import {
  fetchRegionalTrends,
  parseAppleChartsHtml,
  parseAppleMarketingToolsApps,
  parseAppleRssEntries,
  parseArxivAtom,
  parseGitHubRisingRepos,
  parseGooglePlayStoreHtml,
  parseGoogleTrendsRss,
  parseHackerNewsShowHn,
  parseOpenAlexWorks,
  resolveCountryFromIsoOrCode,
} from "@/lib/trending/regionalTrends";
import { buildVerificationLinks } from "@/lib/feasibility/zeroCostGate";
import { MARKET_CAPABILITY_BY_CODE } from "@/lib/capabilities/markets";
import { GET as getTrendingRoute } from "@/app/api/trending/route";
import { GET as getWorstTrendingRoute } from "@/app/api/trending/worst/route";
import {
  parseGooglePlayLowStarReviews,
  parseGooglePlaySearchAppsWithRatings,
  parseGoogleSuggestKeywords,
  parseHnWorstWebIdeas,
} from "@/lib/trending/worstSignals";

test("resolveCountryFromIsoOrCode maps ISO2 and market codes accurately (including GB -> UK)", () => {
  assert.equal(resolveCountryFromIsoOrCode("gb")?.code, "UK");
  assert.equal(resolveCountryFromIsoOrCode("PK")?.code, "PK");
  assert.equal(resolveCountryFromIsoOrCode("nl")?.code, "NL");
  assert.equal(resolveCountryFromIsoOrCode("ZZZ"), null);
});

test("Regional trends parsers extract Google Trends RSS, Apple Apps/Games, Show HN, and GitHub Rising cleanly", () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss><channel>
    <item>
      <title>AI Invoice Tool</title>
      <ht:approx_traffic>50,000+</ht:approx_traffic>
      <pubDate>Thu, 03 Dec 2026 09:00:00 +0000</pubDate>
      <ht:news_item_title>Small businesses adopt AI invoicing</ht:news_item_title>
      <ht:news_item_url>https://example.com/news/1</ht:news_item_url>
      <ht:news_item_source>TechNews</ht:news_item_source>
    </item>
  </channel></rss>`;
  const topics = parseGoogleTrendsRss(xml, "NL");
  assert.equal(topics.length, 1);
  assert.equal(topics[0].title, "AI Invoice Tool");
  assert.equal(topics[0].approxTraffic, "50,000+");
  assert.equal(topics[0].url, "https://example.com/news/1");

  const apps = parseAppleRssEntries(
    {
      feed: {
        entry: [
          {
            id: { label: "https://apps.apple.com/nl/app/id123", attributes: { "im:id": "123" } },
            "im:name": { label: "BudgetBuddy" },
            "im:artist": { label: "Indie Labs" },
            "im:image": [{ label: "https://is1-ssl.mzstatic.com/icon.png" }],
            "im:price": { label: "Free" },
            category: { attributes: { label: "Finance" } },
          },
        ],
      },
    },
    "app"
  );
  assert.equal(apps.length, 1);
  assert.equal(apps[0].name, "BudgetBuddy");
  assert.equal(apps[0].kind, "app");

  const hn = parseHackerNewsShowHn({
    hits: [
      {
        objectID: "42",
        title: "Show HN: Fast SQLite Studio",
        url: "https://sqlitestudio.dev",
        points: 185,
        num_comments: 34,
      },
    ],
  });
  assert.equal(hn.length, 1);
  assert.equal(hn[0].title, "Fast SQLite Studio");
  assert.equal(hn[0].metricLabel, "185 pts");

  const gh = parseGitHubRisingRepos({
    items: [
      {
        id: 1,
        full_name: "acme/open-crm",
        description: "Lightweight open-source CRM",
        html_url: "https://github.com/acme/open-crm",
        stargazers_count: 1420,
      },
    ],
  });
  assert.equal(gh.length, 1);
  assert.equal(gh[0].metricLabel, "★ 1,420");
});

test("fetchRegionalTrends isolates partial upstream failures without crashing", async () => {
  const mockFetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("trends.google.com")) {
      return new Response("Rate limited", { status: 503 });
    }
    if (url.includes("hn.algolia.com")) {
      return new Response(
        JSON.stringify({
          hits: [{ objectID: "1", title: "Show HN: TaxPilot", url: "https://taxpilot.app", points: 90, num_comments: 12 }],
        }),
        { status: 200 }
      );
    }
    return new Response(JSON.stringify({ feed: { entry: [] }, items: [] }), { status: 200 });
  }) as typeof fetch;

  const res = await fetchRegionalTrends({
    market: MARKET_CAPABILITY_BY_CODE.PK,
    detectedFromHeader: true,
    fetchImpl: mockFetch,
  });
  assert.equal(res.country.code, "PK");
  assert.equal(res.detectedFromHeader, true);
  assert.equal(res.sourceStatus.googleTrends, "failed");
  assert.equal(res.sourceStatus.hackerNews, "ok");
  assert.equal(res.websites.length, 1);
});

test("GET /api/trending rejects unsupported country codes with HTTP 400", async () => {
  const badRes = await getTrendingRoute(
    new Request("http://localhost/api/trending?country=ZZZ")
  );
  assert.equal(badRes.status, 400);
});

test("OpenAlex and arXiv parsers extract papers with Google Scholar links, and Feasibility Gate includes Google Scholar", () => {
  const oa = parseOpenAlexWorks({
    results: [
      {
        id: "https://openalex.org/W12345",
        display_name: "Automated Compliance in European SMEs",
        publication_year: 2025,
        cited_by_count: 142,
        doi: "https://doi.org/10.1000/test",
        primary_location: {
          landing_page_url: "https://doi.org/10.1000/test",
          source: { display_name: "Journal of Software Systems" },
        },
        authorships: [{ author: { display_name: "A. Researcher" } }],
      },
    ],
  });
  assert.equal(oa.length, 1);
  assert.equal(oa[0].citedByCount, 142);
  assert.match(oa[0].scholarUrl, /scholar\.google\.com\/scholar\?q=/);

  const arxiv = parseArxivAtom(
    `<feed><entry><id>https://arxiv.org/abs/2601.00001</id><title>Agentic Market Research</title><published>2026-01-15T00:00:00Z</published><author><name>Jane Doe</name></author></entry></feed>`
  );
  assert.equal(arxiv.length, 1);
  assert.equal(arxiv[0].year, 2026);
  assert.equal(arxiv[0].source, "arXiv");

  const links = buildVerificationLinks({
    platform: "Web / SaaS",
    keyword: "sme compliance",
    countryIso2: "NL",
  });
  assert.ok(links.some((l) => l.id === "google_scholar" && l.url.includes("scholar.google.com")));

  // Apple Marketing Tools JSON + Google Play HTML parsers for iOS & Android
  const mtApps = parseAppleMarketingToolsApps(
    {
      feed: {
        results: [
          {
            id: "123",
            name: "Notion",
            artistName: "Notion Labs",
            artworkUrl100: "https://is1-ssl.mzstatic.com/icon.png",
            url: "https://apps.apple.com/us/app/notion/id123",
          },
        ],
      },
    },
    "app"
  );
  assert.equal(mtApps.length, 1);
  assert.equal(mtApps[0].platform, "iOS");

  const playGames = parseGooglePlayStoreHtml(
    `<a href="/store/apps/details?id=com.scopely.monopolygo"><img src="https://play-lh.googleusercontent.com/abc=s256" alt="Icon image MONOPOLY GO!" /><div title="MONOPOLY GO!"><div class="Epkrse ">MONOPOLY GO!</div></div><div aria-label="Rated 4.6 stars out of five stars">4.6</div></a>`,
    "game"
  );
  assert.equal(playGames.length, 1);
  assert.equal(playGames[0].platform, "Android");
  assert.equal(playGames[0].name, "MONOPOLY GO!");
  assert.equal(playGames[0].rating, "4.6★");

  const appleChartGames = parseAppleChartsHtml(
    `<script type="application/json" id="serialized-server-data">${JSON.stringify({
      data: [
        {
          data: {
            segments: [
              {
                chart: "top-free",
                shelves: [
                  {
                    items: [
                      {
                        title: "Tidy Room!",
                        adamId: "6831317859",
                        subtitle: "Puzzle",
                        developerName: "Play Studio",
                        rating: 4.8,
                        icon: { template: "https://is1-ssl.mzstatic.com/img/{w}x{h}{c}.{f}" },
                        clickAction: { pageUrl: "https://apps.apple.com/us/app/tidy-room/id6831317859" },
                      },
                    ],
                  },
                ],
              },
            ],
          },
        },
      ],
    })}</script>`,
    "game"
  );
  assert.equal(appleChartGames.length, 1);
  assert.equal(appleChartGames[0].platform, "iOS");
  assert.equal(appleChartGames[0].name, "Tidy Room!");
  assert.equal(appleChartGames[0].rating, "4.8★");
  assert.equal(appleChartGames[0].iconUrl, "https://is1-ssl.mzstatic.com/img/128x128bb.jpg");
});

test("Worst & Gap Signals parsers extract 1-2 star reviews, low-rated apps, failed web ideas, and low-search keywords", async () => {
  const playApps = parseGooglePlaySearchAppsWithRatings(
    `<a href="/store/apps/details?id=com.buggy.scanner"><img src="https://play-lh.googleusercontent.com/s=1" /><div title="Buggy PDF Scanner"></div><div aria-label="Rated 2.8 stars out of five stars">2.8</div></a>`
  );
  assert.equal(playApps.length, 1);
  assert.equal(playApps[0].rating, 2.8);
  assert.equal(playApps[0].name, "Buggy PDF Scanner");

  const lowReviews = parseGooglePlayLowStarReviews(
    `<h1>Buggy PDF Scanner</h1><div aria-label="Rated 1 stars out of five stars"></div><span class="bp9Aid">March 23, 2025</span><div class="h3YV2d">App crashes every time I scan a receipt and still charges my card.</div><div aria-label="Rated 5 stars out of five stars"></div><div class="h3YV2d">Love this app so much!</div>`,
    { packageId: "com.buggy.scanner" }
  );
  assert.equal(lowReviews.length, 1);
  assert.equal(lowReviews[0].stars, 1);
  assert.equal(lowReviews[0].appName, "Buggy PDF Scanner");

  const worstWeb = parseHnWorstWebIdeas(
    {
      hits: [
        {
          objectID: "999",
          title: "Show HN: Yet another todo list app",
          url: "https://example.com",
          points: 1,
          num_comments: 0,
        },
      ],
    },
    "Zero-Traction Launch"
  );
  assert.equal(worstWeb.length, 1);
  assert.equal(worstWeb[0].category, "Zero-Traction Launch");
  assert.equal(worstWeb[0].title, "Yet another todo list app");

  const lowKws = parseGoogleSuggestKeywords(
    ["why is there no app for ", ["why is there no app for local bakery invoice tracking"]],
    "noapp",
    "US"
  );
  assert.equal(lowKws.length, 1);
  assert.equal(lowKws[0].tailTier, "Ultra Long-Tail");

  const badRes = await getWorstTrendingRoute(
    new Request("https://example.com/api/trending/worst?country=INVALID")
  );
  assert.equal(badRes.status, 400);
});
