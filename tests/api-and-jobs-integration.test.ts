import test from "node:test";
import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { createInMemoryDb, setTestDbOverride } from "@/db";
import { scanJobItems, top5Candidates } from "@/db/schema";
import { COUNTRY_PACK_SEEDS } from "@/db/seedCountryPacks";
import {
  cancelScanJob,
  createOrReuseScanJob,
  executeNextScanJobStep,
  recoverStaleRunningJobItems,
  retryFailedScanJobItems,
} from "@/lib/engine/jobRunner";
import { executeAndPersistLiveScan } from "@/lib/engine/runLiveScan";
import type { HarvestResult } from "@/lib/harvester/countryHarvester";
import {
  SESSION_COOKIE_NAME,
  signSessionToken,
  type WorkspaceSession,
} from "@/lib/security/session";
import { GET as getScansRoute, POST as postScansRoute } from "@/app/api/scans/route";
import {
  DELETE as deleteScanByIdRoute,
  GET as getScanByIdRoute,
} from "@/app/api/scans/[scanId]/route";
import {
  DELETE as revokeShareRoute,
  POST as createShareRoute,
} from "@/app/api/scans/[scanId]/shares/route";
import { POST as addClassERoute } from "@/app/api/scans/[scanId]/class-e/route";
import { GET as getJobByIdRoute, POST as postJobActionRoute } from "@/app/api/jobs/[jobId]/route";
import { POST as postJobsRoute } from "@/app/api/jobs/route";
import { GET as getCapabilitiesRoute } from "@/app/api/capabilities/route";
import { GET as getWorkspaceRoute, POST as postWorkspaceRoute } from "@/app/api/workspace/route";
import { GET as getOpenApiRoute } from "@/app/api/openapi.json/route";
import nextConfig from "../next.config";
import sitemap from "@/app/sitemap";

function buildMockHarvest(countryCode: string, failMode = false): HarvestResult {
  const pack = COUNTRY_PACK_SEEDS[countryCode] ?? COUNTRY_PACK_SEEDS.NL;
  if (failMode) {
    return {
      countryPack: pack,
      items: [],
      queryLogs: [
        {
          platform: "Web / SaaS",
          evidenceClass: "A",
          queryOrEndpoint: "https://hn.algolia.com/api/v1/search?query=test",
          targetDomain: "hn.algolia.com",
          resultsCount: 0,
          executedAt: "2026-11-27T10:00:00.000Z",
        },
      ],
      liveSourceStats: {
        serperHits: 0,
        redditHits: 0,
        appleRssHits: 0,
        playStoreHits: 0,
        fdroidHits: 0,
        googleNewsHits: 0,
        hackerNewsHits: 0,
        stackExchangeHits: 0,
        githubHits: 0,
        openDataHits: 0,
        classCounts: { A: 0, B: 0, C: 0, D: 0 },
        totalLiveFetched: 0,
        queriesExecuted: 1,
        serperEnabled: false,
      },
      fetchDiagnostics: "hn.algolia.com (HTTP 503)",
    };
  }

  return {
    countryPack: pack,
    items: [
      {
        evidenceCode: "EVD-001",
        platform: "Web / SaaS",
        evidenceClass: "B",
        themeSlug: `${countryCode.toLowerCase()}-tax-filing-compliance`,
        sourceUrl: "https://data.worldbank.org/indicator/GC.TAX.TOTL.GD.ZS",
        domainHost: "data.worldbank.org",
        publishedDate: "2026-11-20",
        nativeExcerpt: "Mandatory quarterly VAT e-filing deadline and audit penalties",
        englishTranslation: "Mandatory quarterly VAT e-filing deadline and audit penalties",
        hasHardForcingEvent: true,
      },
      {
        evidenceCode: "EVD-002",
        platform: "iOS",
        evidenceClass: "A",
        themeSlug: `${countryCode.toLowerCase()}-subscription-billing-disputes`,
        sourceUrl: "https://apps.apple.com/nl/app/id100001",
        domainHost: "apps.apple.com",
        publishedDate: "2026-11-21",
        nativeExcerpt: "1★ review: Expensive pricing tier and broken cancellation flow",
        englishTranslation: "1★ review: Expensive pricing tier and broken cancellation flow",
        hasHardForcingEvent: false,
      },
      {
        evidenceCode: "EVD-003",
        platform: "Android",
        evidenceClass: "A",
        themeSlug: `${countryCode.toLowerCase()}-mobile-app-auth-reliability`,
        sourceUrl: "https://play.google.com/store/apps/details?id=com.example.tax",
        domainHost: "play.google.com",
        publishedDate: "2026-11-22",
        nativeExcerpt: "2★ crash on banking login sync after OS update",
        englishTranslation: "2★ crash on banking login sync after OS update",
        hasHardForcingEvent: false,
      },
    ],
    queryLogs: [
      {
        platform: "Web / SaaS",
        evidenceClass: "C",
        queryOrEndpoint: "https://api.worldbank.org/v2/country/NL",
        targetDomain: "api.worldbank.org",
        resultsCount: 1,
        executedAt: "2026-11-27T10:00:00.000Z",
      },
      {
        platform: "iOS",
        evidenceClass: "A",
        queryOrEndpoint: "https://itunes.apple.com/nl/rss/customerreviews",
        targetDomain: "itunes.apple.com",
        resultsCount: 1,
        executedAt: "2026-11-27T10:00:00.000Z",
      },
    ],
    liveSourceStats: {
      serperHits: 0,
      redditHits: 0,
      appleRssHits: 1,
      playStoreHits: 1,
      fdroidHits: 0,
      googleNewsHits: 0,
      hackerNewsHits: 0,
      stackExchangeHits: 0,
      githubHits: 0,
      openDataHits: 1,
      classCounts: { A: 2, B: 1, C: 0, D: 0 },
      totalLiveFetched: 3,
      queriesExecuted: 2,
      serperEnabled: false,
    },
    fetchDiagnostics: "none",
  };
}

async function makeCookieHeader(session: Omit<WorkspaceSession, "authenticatedCookie">): Promise<string> {
  const token = await signSessionToken(session);
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`;
}

test("API validation rejects invalid country/platform, enforces idempotency, and returns all 4 market tiers", async () => {
  const db = createInMemoryDb();
  setTestDbOverride(db);

  try {
    const ownerCookie = await makeCookieHeader({
      workspaceId: "ws_alpha",
      userId: "owner_1",
      role: "owner",
      issuedAt: Date.now(),
    });

    // 1. GET /api/scans exposes all 4 tiers (16 + 12 + 12 + 10 = 50)
    const listRes = await getScansRoute(
      new Request("http://localhost/api/scans", { headers: { cookie: ownerCookie } })
    );
    assert.equal(listRes.status, 200);
    const listJson = (await listRes.json()) as {
      tier1Countries: unknown[];
      tier2Countries: unknown[];
      tier3Countries: unknown[];
      tier4Countries: unknown[];
      markets: unknown[];
    };
    assert.equal(listJson.tier1Countries.length, 16);
    assert.equal(listJson.tier2Countries.length, 12);
    assert.equal(listJson.tier3Countries.length, 12);
    assert.equal(listJson.tier4Countries.length, 10);
    assert.equal(listJson.markets.length, 50);

    // 2. POST /api/scans rejects invalid country code with 400
    const badCountryRes = await postScansRoute(
      new Request("http://localhost/api/scans", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: ownerCookie },
        body: JSON.stringify({ countryCode: "ZZZ", platforms: ["Web / SaaS"] }),
      })
    );
    assert.equal(badCountryRes.status, 400);

    // 3. POST /api/scans rejects unsupported platform with 400
    const badPlatRes = await postScansRoute(
      new Request("http://localhost/api/scans", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: ownerCookie },
        body: JSON.stringify({ countryCode: "NL", platforms: ["WatchOS"] }),
      })
    );
    assert.equal(badPlatRes.status, 400);

    // 4. Idempotent scan execution prevents duplicate persisted scans
    const firstRun = await executeAndPersistLiveScan({
      db,
      countryCode: "NL",
      platforms: ["Web / SaaS", "iOS", "Android"],
      workspaceId: "ws_alpha",
      userId: "owner_1",
      idempotencyKey: "idem_nl_001",
      harvestOverride: async ({ countryCode }) => buildMockHarvest(countryCode),
    });
    assert.equal(firstRun.ok, true);
    assert.equal(firstRun.deduplicated, undefined);
    assert.equal(firstRun.totalCollected, 3);

    const duplicateRun = await executeAndPersistLiveScan({
      db,
      countryCode: "NL",
      platforms: ["Web / SaaS", "iOS", "Android"],
      workspaceId: "ws_alpha",
      userId: "owner_1",
      idempotencyKey: "idem_nl_001",
      harvestOverride: async ({ countryCode }) => buildMockHarvest(countryCode),
    });
    assert.equal(duplicateRun.deduplicated, true);
    assert.equal(duplicateRun.scanId, firstRun.scanId);
  } finally {
    setTestDbOverride(null);
  }
});

test("Durable job runner isolates partial failures, retries only failed countries, recovers stale locks, and cancels safely", async () => {
  const db = createInMemoryDb();
  setTestDbOverride(db);

  try {
    const session: WorkspaceSession = {
      workspaceId: "ws_jobs",
      userId: "owner_jobs",
      role: "owner",
      issuedAt: Date.now(),
      authenticatedCookie: true,
    };

    const created = await createOrReuseScanJob({
      db,
      session,
      countryCodes: ["NL", "DE", "UK"],
      platforms: ["Web / SaaS", "Android"],
      customTopic: "VAT e-invoicing",
      idempotencyKey: "batch_idem_1",
    });
    assert.equal(created.job.status, "queued");
    assert.equal(created.items.length, 3);

    // Duplicate job request reuses existing job
    const dedup = await createOrReuseScanJob({
      db,
      session,
      countryCodes: ["NL", "DE", "UK"],
      platforms: ["Web / SaaS", "Android"],
      idempotencyKey: "batch_idem_1",
    });
    assert.equal(dedup.deduplicated, true);
    assert.equal(dedup.job.id, created.job.id);

    // Step 1 (NL succeeds)
    const step1 = await executeNextScanJobStep({
      db,
      jobId: created.job.id,
      session,
      harvestOverride: async ({ countryCode }) => buildMockHarvest(countryCode, false),
    });
    assert.equal(step1.hasMoreQueued, true);
    assert.equal(step1.state.job.completedCountries, 1);
    const nlScanId = step1.state.items[0].scanId;
    assert.ok(nlScanId);

    // Step 2 (DE fails -> partial failure)
    const step2 = await executeNextScanJobStep({
      db,
      jobId: created.job.id,
      session,
      harvestOverride: async ({ countryCode }) => buildMockHarvest(countryCode, true),
    });
    assert.equal(step2.hasMoreQueued, true);
    assert.equal(step2.state.job.failedCountries, 1);

    // Step 3 (UK succeeds -> overall job becomes completed_with_errors, preserving NL & UK)
    const step3 = await executeNextScanJobStep({
      db,
      jobId: created.job.id,
      session,
      harvestOverride: async ({ countryCode }) => buildMockHarvest(countryCode, false),
    });
    assert.equal(step3.hasMoreQueued, false);
    assert.equal(step3.state.job.status, "completed_with_errors");
    assert.equal(step3.state.job.completedCountries, 2);
    assert.equal(step3.state.job.failedCountries, 1);

    // Retry failed items ONLY -> NL scanId remains untouched, only DE is re-queued
    const retried = await retryFailedScanJobItems({
      db,
      jobId: created.job.id,
      session,
    });
    assert.equal(retried.job.status, "queued");
    assert.equal(retried.items[0].status, "completed");
    assert.equal(retried.items[0].scanId, nlScanId);
    assert.equal(retried.items[1].status, "queued");

    // Step DE again with healthy harvest -> job transitions to completed (3/3)
    const stepRetry = await executeNextScanJobStep({
      db,
      jobId: created.job.id,
      session,
      harvestOverride: async ({ countryCode }) => buildMockHarvest(countryCode, false),
    });
    assert.equal(stepRetry.state.job.status, "completed");
    assert.equal(stepRetry.state.job.completedCountries, 3);
    assert.equal(stepRetry.state.items[0].scanId, nlScanId);

    // Stale running item recovery (>90s old) + cancellation
    const cancellable = await createOrReuseScanJob({
      db,
      session,
      countryCodes: ["US", "CA"],
      platforms: ["Web / SaaS"],
    });
    await db
      .update(scanJobItems)
      .set({
        status: "running",
        startedAt: "2026-11-27T00:00:00.000Z",
        updatedAt: "2026-11-27T00:00:00.000Z",
      })
      .where(eq(scanJobItems.id, cancellable.items[0].id));

    const recoveredCount = await recoverStaleRunningJobItems(
      db,
      cancellable.job.id,
      Date.parse("2026-11-27T00:05:00.000Z")
    );
    assert.equal(recoveredCount, 1);

    const cancelled = await cancelScanJob({
      db,
      jobId: cancellable.job.id,
      session,
    });
    assert.equal(cancelled.job.status, "cancelled");
    assert.ok(cancelled.items.every((i) => i.status === "cancelled"));
  } finally {
    setTestDbOverride(null);
  }
});

test("Workspace isolation, read-only client RBAC, expiring/revocable share links, GET idempotency, and private sitemap", async () => {
  const db = createInMemoryDb();
  setTestDbOverride(db);

  try {
    const wsACookie = await makeCookieHeader({
      workspaceId: "ws_tenant_a",
      userId: "owner_a",
      role: "owner",
      issuedAt: Date.now(),
    });
    const wsAReadOnlyCookie = await makeCookieHeader({
      workspaceId: "ws_tenant_a",
      userId: "client_ro",
      role: "read_only_client",
      issuedAt: Date.now(),
    });
    const wsBCookie = await makeCookieHeader({
      workspaceId: "ws_tenant_b",
      userId: "owner_b",
      role: "owner",
      issuedAt: Date.now(),
    });

    const scanA = await executeAndPersistLiveScan({
      db,
      countryCode: "NL",
      platforms: ["Web / SaaS", "iOS", "Android"],
      workspaceId: "ws_tenant_a",
      userId: "owner_a",
      harvestOverride: async ({ countryCode }) => buildMockHarvest(countryCode),
    });

    // 1. Cross-workspace GET /api/scans/[scanId] is denied (403)
    const crossRead = await getScanByIdRoute(
      new Request(`http://localhost/api/scans/${scanA.scanId}`, {
        headers: { cookie: wsBCookie },
      }),
      { params: Promise.resolve({ scanId: scanA.scanId }) }
    );
    assert.equal(crossRead.status, 403);

    // 2. Read-only client in ws_tenant_a can GET (200) but CANNOT mutate Class E or delete (403)
    const roRead = await getScanByIdRoute(
      new Request(`http://localhost/api/scans/${scanA.scanId}`, {
        headers: { cookie: wsAReadOnlyCookie },
      }),
      { params: Promise.resolve({ scanId: scanA.scanId }) }
    );
    assert.equal(roRead.status, 200);

    const roWriteClassE = await addClassERoute(
      new Request(`http://localhost/api/scans/${scanA.scanId}/class-e`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: wsAReadOnlyCookie },
        body: JSON.stringify({ excerpt: "Hypothesis attempt by read-only user" }),
      }),
      { params: Promise.resolve({ scanId: scanA.scanId }) }
    );
    assert.equal(roWriteClassE.status, 403);

    const roDelete = await deleteScanByIdRoute(
      new Request(`http://localhost/api/scans/${scanA.scanId}`, {
        method: "DELETE",
        headers: { cookie: wsAReadOnlyCookie },
      }),
      { params: Promise.resolve({ scanId: scanA.scanId }) }
    );
    assert.equal(roDelete.status, 403);

    // 3. Owner creates a client share link -> Tenant B can view & export Markdown with ?share=token, then revoke blocks it!
    const shareRes = await createShareRoute(
      new Request(`http://localhost/api/scans/${scanA.scanId}/shares`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: wsACookie },
        body: JSON.stringify({ label: "Board review", expiresInDays: 7 }),
      }),
      { params: Promise.resolve({ scanId: scanA.scanId }) }
    );
    assert.equal(shareRes.status, 201);
    const shareJson = (await shareRes.json()) as {
      share: { id: string; token: string };
    };

    const sharedRead = await getScanByIdRoute(
      new Request(
        `http://localhost/api/scans/${scanA.scanId}?share=${shareJson.share.token}`,
        { headers: { cookie: wsBCookie } }
      ),
      { params: Promise.resolve({ scanId: scanA.scanId }) }
    );
    assert.equal(sharedRead.status, 200);

    const sharedMd = await getScanByIdRoute(
      new Request(
        `http://localhost/api/scans/${scanA.scanId}?format=markdown&share=${shareJson.share.token}`,
        { headers: { cookie: wsBCookie } }
      ),
      { params: Promise.resolve({ scanId: scanA.scanId }) }
    );
    assert.equal(sharedMd.status, 200);
    const mdText = await sharedMd.text();
    assert.match(mdText, /Report Version:\*\* `v2\.0\.0`/);
    assert.match(mdText, /Scoring Methodology:\*\* `v1\.0\.0`/);

    // Revoke share link -> immediate 403
    const revokeRes = await revokeShareRoute(
      new Request(`http://localhost/api/scans/${scanA.scanId}/shares`, {
        method: "DELETE",
        headers: { "content-type": "application/json", cookie: wsACookie },
        body: JSON.stringify({ shareId: shareJson.share.id }),
      }),
      { params: Promise.resolve({ scanId: scanA.scanId }) }
    );
    assert.equal(revokeRes.status, 200);

    const afterRevoke = await getScanByIdRoute(
      new Request(
        `http://localhost/api/scans/${scanA.scanId}?share=${shareJson.share.token}`,
        { headers: { cookie: wsBCookie } }
      ),
      { params: Promise.resolve({ scanId: scanA.scanId }) }
    );
    assert.equal(afterRevoke.status, 403);

    // 4. Verify GET /api/scans/[scanId] does not mutate D1 top5_candidates rows on read
    const beforeRows = await db
      .select()
      .from(top5Candidates)
      .where(eq(top5Candidates.scanId, scanA.scanId));
    await getScanByIdRoute(
      new Request(`http://localhost/api/scans/${scanA.scanId}`, {
        headers: { cookie: wsACookie },
      }),
      { params: Promise.resolve({ scanId: scanA.scanId }) }
    );
    const afterRows = await db
      .select()
      .from(top5Candidates)
      .where(eq(top5Candidates.scanId, scanA.scanId));
    assert.deepEqual(afterRows, beforeRows);

    // 5. Cross-workspace job status read returns 403
    const jobA = await createOrReuseScanJob({
      db,
      session: {
        workspaceId: "ws_tenant_a",
        userId: "owner_a",
        role: "owner",
        issuedAt: Date.now(),
        authenticatedCookie: true,
      },
      countryCodes: ["NL"],
      platforms: ["Web / SaaS"],
    });
    const crossJobRead = await getJobByIdRoute(
      new Request(`http://localhost/api/jobs/${jobA.job.id}`, {
        headers: { cookie: wsBCookie },
      }),
      { params: Promise.resolve({ jobId: jobA.job.id }) }
    );
    assert.equal(crossJobRead.status, 403);

    // 6. Public sitemap never leaks /results/ or /v/ URLs
    const entries = sitemap();
    assert.equal(entries.length, 54); // /, /markets, /privacy, /terms + 50 market pages
    assert.equal(
      entries.some((e) => e.url.includes("/results/") || e.url.includes("/v/")),
      false
    );
  } finally {
    setTestDbOverride(null);
  }
});

test("Capabilities API, Workspace RBAC session cookies, Jobs HTTP routes, OpenAPI spec, and Security Headers", async () => {
  const db = createInMemoryDb();
  setTestDbOverride(db);

  try {
    // 1. GET /api/capabilities returns authoritative 50-market summary
    const capRes = await getCapabilitiesRoute();
    assert.equal(capRes.status, 200);
    const capJson = (await capRes.json()) as {
      summary: {
        totalSupportedMarkets: number;
        scoringMethodologyVersion: string;
        tierCounts: { tier1: number; tier2: number; tier3: number; tier4: number };
      };
      markets: unknown[];
    };
    assert.equal(capJson.summary.totalSupportedMarkets, 50);
    assert.equal(capJson.markets.length, 50);
    assert.equal(capJson.summary.scoringMethodologyVersion, "1.0.0");
    assert.deepEqual(capJson.summary.tierCounts, { tier1: 16, tier2: 12, tier3: 12, tier4: 10 });

    // 2. POST /api/workspace issues signed HttpOnly cookie and validates roles
    const badRoleRes = await postWorkspaceRoute(
      new Request("https://gtm-validation-engine.sardar-khan299.workers.dev/api/workspace", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ workspaceId: "ws_demo", role: "super_root" }),
      })
    );
    assert.equal(badRoleRes.status, 400);

    const switchRoRes = await postWorkspaceRoute(
      new Request("https://gtm-validation-engine.sardar-khan299.workers.dev/api/workspace", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ workspaceId: "ws_demo", role: "read_only_client" }),
      })
    );
    assert.equal(switchRoRes.status, 200);
    const setCookie = switchRoRes.headers.get("Set-Cookie") ?? "";
    assert.match(setCookie, /gtm_ws_session=/);
    assert.match(setCookie, /HttpOnly/);
    assert.match(setCookie, /SameSite=Lax/);
    assert.match(setCookie, /Secure/);

    const cookiePair = setCookie.split(";")[0];
    const verifyWsRes = await getWorkspaceRoute(
      new Request("https://gtm-validation-engine.sardar-khan299.workers.dev/api/workspace", {
        headers: { cookie: cookiePair },
      })
    );
    const verifyWsJson = (await verifyWsRes.json()) as {
      session: { workspaceId: string; role: string };
      auditEvents: unknown[];
    };
    assert.equal(verifyWsJson.session.workspaceId, "ws_demo");
    assert.equal(verifyWsJson.session.role, "read_only_client");
    // Read-only clients do not receive admin security audit logs
    assert.equal(verifyWsJson.auditEvents.length, 0);

    // 3. Read-only client is denied POST /api/jobs (403), while researcher succeeds (201) & cancels (200)
    const roJobCreate = await postJobsRoute(
      new Request("http://localhost/api/jobs", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: cookiePair },
        body: JSON.stringify({ countryCodes: ["NL", "DE"], platforms: ["Web / SaaS"] }),
      })
    );
    assert.equal(roJobCreate.status, 403);

    const researcherCookie = await makeCookieHeader({
      workspaceId: "ws_demo",
      userId: "res_1",
      role: "researcher",
      issuedAt: Date.now(),
    });
    const okJobCreate = await postJobsRoute(
      new Request("http://localhost/api/jobs", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: researcherCookie },
        body: JSON.stringify({ countryCodes: ["NL", "DE"], platforms: ["Web / SaaS"] }),
      })
    );
    assert.equal(okJobCreate.status, 201);
    const createdPayload = (await okJobCreate.json()) as { job: { id: string } };

    const cancelRes = await postJobActionRoute(
      new Request(`http://localhost/api/jobs/${createdPayload.job.id}`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: researcherCookie },
        body: JSON.stringify({ action: "cancel" }),
      }),
      { params: Promise.resolve({ jobId: createdPayload.job.id }) }
    );
    assert.equal(cancelRes.status, 200);
    const cancelJson = (await cancelRes.json()) as { state: { job: { status: string } } };
    assert.equal(cancelJson.state.job.status, "cancelled");

    // 4. OpenAPI 3.1.0 endpoint documents /api/capabilities, /api/jobs, /api/scans
    const openApiRes = await getOpenApiRoute();
    assert.equal(openApiRes.status, 200);
    const openApiJson = (await openApiRes.json()) as {
      openapi: string;
      paths: Record<string, unknown>;
    };
    assert.equal(openApiJson.openapi, "3.1.0");
    assert.ok(openApiJson.paths["/api/capabilities"]);
    assert.ok(openApiJson.paths["/api/jobs"]);
    assert.ok(openApiJson.paths["/api/scans"]);

    // 5. Security headers configured in next.config.ts
    assert.ok(nextConfig.headers);
    const headerRules = await nextConfig.headers();
    const globalHeaders = headerRules.find((r) => r.source === "/(.*)")?.headers ?? [];
    const headerMap = new Map(globalHeaders.map((h) => [h.key, h.value]));
    assert.equal(headerMap.get("X-Content-Type-Options"), "nosniff");
    assert.equal(headerMap.get("X-Frame-Options"), "DENY");
    assert.match(headerMap.get("Content-Security-Policy") ?? "", /frame-ancestors 'none'/);
    assert.match(headerMap.get("Permissions-Policy") ?? "", /camera=\(\)/);
  } finally {
    setTestDbOverride(null);
  }
});
