import test from "node:test";
import assert from "node:assert/strict";
import { createInMemoryDb, setTestDbOverride } from "@/db";
import {
  buildAndroidAlphabetSoupQueries,
  buildVerificationLinks,
  buildWebIntentPhrases,
  compareEngineWithGate,
  estimateIosCpiFromSuggestedBid,
  evaluateZeroCostGate,
} from "@/lib/feasibility/zeroCostGate";
import { GET as getScanByIdRoute } from "@/app/api/scans/[scanId]/route";
import {
  computeAutoSignals,
  parseItunesSearchResults,
  summarizeIosWeakness,
} from "@/lib/feasibility/autoSignals";
import { executeAndPersistLiveScan } from "@/lib/engine/runLiveScan";
import { COUNTRY_PACK_SEEDS } from "@/db/seedCountryPacks";
import { SESSION_COOKIE_NAME, signSessionToken, type WorkspaceSession } from "@/lib/security/session";
import {
  GET as getFeasibilityRoute,
  POST as postFeasibilityRoute,
} from "@/app/api/scans/[scanId]/feasibility/route";
import { POST as createShareRoute } from "@/app/api/scans/[scanId]/shares/route";

async function makeCookieHeader(
  session: Omit<WorkspaceSession, "authenticatedCookie">
): Promise<string> {
  const token = await signSessionToken(session);
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`;
}

test("Zero-Cost Gate evaluates Web, iOS, and Android 3-of-4 thresholds accurately", () => {
  // Web: 3 of 4 passing -> approved
  const webApproved = evaluateZeroCostGate(
    "Web / SaaS",
    {
      webMonthlySearches: 2400,
      webTopOfPageBid: 1.45,
      webTop5WeakSupply: true,
      webClearAdvantage: false,
    },
    null
  );
  assert.equal(webApproved.passCount, 3);
  assert.equal(webApproved.failCount, 1);
  assert.equal(webApproved.verdict, "approved");

  // Web: 2 failures -> cannot reach 3/4 -> rejected
  const webRejected = evaluateZeroCostGate(
    "Web / SaaS",
    {
      webMonthlySearches: 800,
      webTopOfPageBid: 0.4,
    },
    null
  );
  assert.equal(webRejected.verdict, "rejected");

  // iOS: Search Popularity 75 passes with studio-competition warning
  const iosPopular = evaluateZeroCostGate(
    "iOS",
    {
      iosSearchPopularity: 75,
      iosIapMonthlyPrice: 5.99,
      iosTopAppsWeak: true,
    },
    null
  );
  assert.equal(iosPopular.verdict, "approved");
  assert.match(iosPopular.checks[0].warning ?? "", /Above 65/);

  // Android: RevenueCat SDK passes Proven Money; AppsFlyer alone does not
  const androidRevCat = evaluateZeroCostGate(
    "Android",
    {
      androidRisingTrend: true,
      androidNewAppVelocity: true,
      androidMonetizationSdks: ["revenuecat", "appsflyer"],
    },
    null
  );
  assert.equal(androidRevCat.verdict, "approved");

  const androidUaOnly = evaluateZeroCostGate(
    "Android",
    {
      androidMonetizationSdks: ["appsflyer"],
    },
    null
  );
  assert.equal(androidUaOnly.checks[2].status, "fail");
});

test("Engine vs Zero-Cost Gate comparison enforces kill-switch precedence and alignment states", () => {
  const approvedGate = evaluateZeroCostGate(
    "Web / SaaS",
    {
      webMonthlySearches: 3000,
      webTopOfPageBid: 2.0,
      webTop5WeakSupply: true,
    },
    null
  );

  const aligned = compareEngineWithGate({
    engineVerdict: "Tier 1 Go",
    engineScore: 78,
    killSwitchCount: 0,
    gate: approvedGate,
  });
  assert.equal(aligned.kind, "aligned_go");

  const killOverride = compareEngineWithGate({
    engineVerdict: "No-Go",
    engineScore: 49,
    killSwitchCount: 1,
    gate: approvedGate,
  });
  assert.equal(killOverride.kind, "kill_switch_override");
  assert.equal(killOverride.tone, "negative");
});

test("iTunes Search parser detects < 3.8★ and 365+ day staleness, and autoSignals detects Android ASO gap", () => {
  const nowMs = Date.parse("2026-11-28T00:00:00Z");
  const apps = parseItunesSearchResults(
    {
      results: [
        {
          trackName: "Legacy Tax Calc",
          sellerName: "Old Corp",
          averageUserRating: 3.2,
          userRatingCount: 120,
          currentVersionReleaseDate: "2024-01-01T00:00:00Z",
          formattedPrice: "Free",
          trackViewUrl: "https://apps.apple.com/nl/app/id123",
        },
        {
          trackName: "Stale Tracker",
          sellerName: "Indie Dev",
          averageUserRating: 4.3,
          userRatingCount: 50,
          currentVersionReleaseDate: "2025-05-01T00:00:00Z",
          formattedPrice: "Free",
          trackViewUrl: "https://apps.apple.com/nl/app/id456",
        },
      ],
    },
    nowMs
  );
  assert.equal(apps.length, 2);
  assert.equal(apps[0].isWeak, true);
  assert.equal(apps[1].isWeak, true);
  assert.equal(summarizeIosWeakness(apps), true);

  const auto = computeAutoSignals({
    targetKeyword: "vat invoicing",
    countryIso2: "NL",
    citedUrls: [
      "https://reddit.com/r/dutch/1",
      "https://quora.com/tax",
      "https://stackoverflow.com/q/1",
      "https://example.com/blog",
    ],
    candidateEvidence: [
      {
        sourceUrl: "https://apps.apple.com/nl/app/id1",
        domainHost: "apps.apple.com",
        nativeExcerpt: "1★ crash when exporting PDF",
        platform: "iOS",
      },
    ],
    competitorAudits: [
      { incumbentName: "Generic Finance Suite", platform: "Android" },
      { incumbentName: "MoneyBook Pro", platform: "Android" },
    ],
    ios: { status: "ok", apps },
    benchmarkSearchCpc: "€1.40",
  });
  assert.equal(auto.webWeakSupplyAuto, true);
  assert.equal(auto.androidAsoGapAuto, true);
  assert.equal(auto.lowStarReviewCount, 1);

  const links = buildVerificationLinks({
    platform: "Web / SaaS",
    keyword: "vat invoicing",
    countryIso2: "NL",
    competitorName: "Moneybird",
    competitorDomain: "moneybird.nl",
  });
  assert.ok(links.some((l) => l.id === "meta_ad_library" && l.url.includes("country=NL")));
  assert.ok(links.some((l) => l.id === "similarweb" && l.url.includes("moneybird.nl")));
});

test("Feasibility API enforces workspace RBAC, persists manual verification, and allows share-link reads", async () => {
  const db = createInMemoryDb();
  setTestDbOverride(db);

  try {
    const ownerCookie = await makeCookieHeader({
      workspaceId: "ws_fg",
      userId: "owner_fg",
      role: "owner",
      issuedAt: Date.now(),
    });
    const roCookie = await makeCookieHeader({
      workspaceId: "ws_fg",
      userId: "client_fg",
      role: "read_only_client",
      issuedAt: Date.now(),
    });
    const otherCookie = await makeCookieHeader({
      workspaceId: "ws_other",
      userId: "owner_other",
      role: "owner",
      issuedAt: Date.now(),
    });

    const scan = await executeAndPersistLiveScan({
      db,
      countryCode: "NL",
      platforms: ["Web / SaaS", "iOS"],
      workspaceId: "ws_fg",
      userId: "owner_fg",
      harvestOverride: async () => ({
        countryPack: COUNTRY_PACK_SEEDS.NL,
        items: [
          {
            evidenceCode: "EVD-001",
            platform: "Web / SaaS",
            evidenceClass: "B",
            themeSlug: "nl-vat-invoicing-compliance",
            sourceUrl: "https://reddit.com/r/dutch/comments/1",
            domainHost: "reddit.com",
            publishedDate: "2026-11-20",
            nativeExcerpt: "Mandatory quarterly VAT e-filing deadline frustration",
            englishTranslation: "Mandatory quarterly VAT e-filing deadline frustration",
            hasHardForcingEvent: true,
          },
          {
            evidenceCode: "EVD-002",
            platform: "iOS",
            evidenceClass: "A",
            themeSlug: "nl-vat-invoicing-compliance",
            sourceUrl: "https://apps.apple.com/nl/app/id100001",
            domainHost: "apps.apple.com",
            publishedDate: "2026-11-21",
            nativeExcerpt: "1★ review: PDF export crashes every quarter",
            englishTranslation: "1★ review: PDF export crashes every quarter",
            hasHardForcingEvent: false,
          },
        ],
        queryLogs: [],
        liveSourceStats: {
          serperHits: 0,
          redditHits: 1,
          appleRssHits: 1,
          playStoreHits: 0,
          fdroidHits: 0,
          googleNewsHits: 0,
          hackerNewsHits: 0,
          stackExchangeHits: 0,
          githubHits: 0,
          openDataHits: 0,
          classCounts: { A: 1, B: 1, C: 0, D: 0 },
          totalLiveFetched: 2,
          queriesExecuted: 2,
          serperEnabled: false,
        },
        fetchDiagnostics: "none",
      }),
    });

    // 1. GET returns gate payloads for Top-5 candidates
    const getRes = await getFeasibilityRoute(
      new Request(`http://localhost/api/scans/${scan.scanId}/feasibility`, {
        headers: { cookie: ownerCookie },
      }),
      { params: Promise.resolve({ scanId: scan.scanId }) }
    );
    assert.equal(getRes.status, 200);
    const getJson = (await getRes.json()) as {
      gatesByCandidate: Record<string, { candidateId: string; gate: { verdict: string } }>;
    };
    const candidateId = Object.keys(getJson.gatesByCandidate)[0];
    assert.ok(candidateId);

    // 2. Read-only client cannot POST (403)
    const roPost = await postFeasibilityRoute(
      new Request(`http://localhost/api/scans/${scan.scanId}/feasibility`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: roCookie },
        body: JSON.stringify({ candidateId, manualInputs: { webMonthlySearches: 5000 } }),
      }),
      { params: Promise.resolve({ scanId: scan.scanId }) }
    );
    assert.equal(roPost.status, 403);

    // 3. Owner persists manual verification -> passes 3/4 gate
    const saveRes = await postFeasibilityRoute(
      new Request(`http://localhost/api/scans/${scan.scanId}/feasibility`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: ownerCookie },
        body: JSON.stringify({
          candidateId,
          platform: "Web / SaaS",
          targetKeyword: "vat invoice template",
          manualInputs: {
            webMonthlySearches: 4200,
            webTopOfPageBid: 1.9,
            webTop5WeakSupply: true,
          },
        }),
      }),
      { params: Promise.resolve({ scanId: scan.scanId }) }
    );
    assert.equal(saveRes.status, 200);
    const saveJson = (await saveRes.json()) as {
      feasibility: { gate: { verdict: string; passCount: number } };
    };
    assert.equal(saveJson.feasibility.gate.verdict, "approved");
    assert.equal(saveJson.feasibility.gate.passCount, 3);

    // 4. Cross-workspace GET denied (403), but valid share link succeeds (200)
    const crossGet = await getFeasibilityRoute(
      new Request(`http://localhost/api/scans/${scan.scanId}/feasibility`, {
        headers: { cookie: otherCookie },
      }),
      { params: Promise.resolve({ scanId: scan.scanId }) }
    );
    assert.equal(crossGet.status, 403);

    const shareRes = await createShareRoute(
      new Request(`http://localhost/api/scans/${scan.scanId}/shares`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: ownerCookie },
        body: JSON.stringify({ label: "Feasibility client share", expiresInDays: 3 }),
      }),
      { params: Promise.resolve({ scanId: scan.scanId }) }
    );
    const shareJson = (await shareRes.json()) as { share: { token: string } };
    const sharedGet = await getFeasibilityRoute(
      new Request(
        `http://localhost/api/scans/${scan.scanId}/feasibility?share=${shareJson.share.token}`,
        { headers: { cookie: otherCookie } }
      ),
      { params: Promise.resolve({ scanId: scan.scanId }) }
    );
    assert.equal(sharedGet.status, 200);

    // 5. Verify new PDF playbook helpers: Web intent phrases, Similarweb <40% bounce, iOS CPI = Bid*2, Android ASO + alphabet soup, clientIosApps fallback, and Markdown/CSV export parity
    const intentPhrases = buildWebIntentPhrases("freelance invoice", "NL");
    assert.deepEqual(
      intentPhrases.map((p) => p.phrase),
      [
        "freelance invoice template",
        "freelance invoice calculator",
        "freelance invoice generator",
        "freelance invoice tracker",
      ]
    );
    assert.equal(estimateIosCpiFromSuggestedBid(1.35), 2.7);
    const alphaQueries = buildAndroidAlphabetSoupQueries("invoice", "NL");
    assert.ok(alphaQueries.some((q) => q.query === "invoice a" && q.playUrl.includes("gl=NL")));

    // Persist iOS suggested bid + Top 3 complaints + clientIosApps browser fallback
    const iosFallbackSave = await postFeasibilityRoute(
      new Request(`http://localhost/api/scans/${scan.scanId}/feasibility`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: ownerCookie },
        body: JSON.stringify({
          candidateId,
          platform: "iOS",
          targetKeyword: "invoice",
          manualInputs: {
            iosSearchPopularity: 48,
            iosSuggestedBid: 1.25,
            iosIapMonthlyPrice: 6.99,
            iosTopComplaints: ["PDF export crash", "Confusing VAT setup", "Hidden paywall"],
            iosFixesTopComplaint: true,
          },
          clientIosApps: [
            {
              name: "Old Invoice App",
              seller: "Legacy Co",
              rating: 3.1,
              ratingCount: 95,
              daysSinceUpdate: 420,
              price: "Free",
              url: "https://apps.apple.com/nl/app/id999",
              isWeak: true,
            },
            {
              name: "Stale Billing",
              seller: "Old Dev",
              rating: 4.1,
              ratingCount: 40,
              daysSinceUpdate: 500,
              price: "Free",
              url: "https://apps.apple.com/nl/app/id888",
              isWeak: true,
            },
          ],
        }),
      }),
      { params: Promise.resolve({ scanId: scan.scanId }) }
    );
    assert.equal(iosFallbackSave.status, 200);
    const iosJson = (await iosFallbackSave.json()) as {
      feasibility: {
        gate: { passCount: number; verdict: string; checks: Array<{ evidence: string }> };
        autoSignals: { iosLookupStatus: string; iosWeakCompetitionAuto: boolean };
      };
    };
    assert.equal(iosJson.feasibility.autoSignals.iosLookupStatus, "ok");
    assert.equal(iosJson.feasibility.autoSignals.iosWeakCompetitionAuto, true);
    assert.equal(iosJson.feasibility.gate.passCount, 4);
    assert.match(iosJson.feasibility.gate.checks[0].evidence, /Estimated CPI: \$2\.50/);

    // Verify Markdown & CSV exports include the persisted Zero-Cost 3-of-4 Gate section
    const mdExportRes = await getScanByIdRoute(
      new Request(`http://localhost/api/scans/${scan.scanId}?format=markdown`, {
        headers: { cookie: ownerCookie },
      }),
      { params: Promise.resolve({ scanId: scan.scanId }) }
    );
    assert.equal(mdExportRes.status, 200);
    const mdText = await mdExportRes.text();
    assert.match(mdText, /Zero-Cost 3-of-4 Product Feasibility Gate Calibration/);
    assert.match(mdText, /Estimated iOS CPI \(Bid × 2\): \$2\.50/);
    assert.match(mdText, /PDF export crash/);

    const csvExportRes = await getScanByIdRoute(
      new Request(`http://localhost/api/scans/${scan.scanId}?format=csv`, {
        headers: { cookie: ownerCookie },
      }),
      { params: Promise.resolve({ scanId: scan.scanId }) }
    );
    assert.equal(csvExportRes.status, 200);
    const csvText = await csvExportRes.text();
    assert.match(csvText, /# ZERO_COST_FEASIBILITY_GATE_V1/);
    assert.match(csvText, /"\$2\.50"/);
  } finally {
    setTestDbOverride(null);
  }
});
