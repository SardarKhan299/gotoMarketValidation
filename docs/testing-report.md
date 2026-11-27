# Testing & Verification Report

**Application:** GTM Validation Engine  
**Verification Date:** 2026-11-27  
**Automated Suite Command:** `npm test` (`tsc -p tsconfig.test.json && node --test`)  
**Type-Check Command:** `./node_modules/.bin/tsc --noEmit`

---

## 1. Executive Summary

| Verification Layer | Command / Method | Result | Details |
| :--- | :--- | :--- | :--- |
| **TypeScript Static Type Check** | `./node_modules/.bin/tsc --noEmit` | **PASS** (`exit 0`) | Strict TypeScript across App Router, Drizzle D1 schema, API routes, and components |
| **Unit, Scoring, Capability & Integration Tests** | `npm test` | **PASS (`29 / 29`)** | `0` failed, `0` skipped, `313.75ms` total duration |
| **Production App & Worker Build** | `opennextjs-cloudflare build` | **PASS** | `72 / 72` static & dynamic App Router routes compiled + `.open-next/worker.js` bundled |
| **Live Browser DevTools E2E Session** | `browser` subagent (`chrome_devtools` MCP) | **BLOCKED (Environment)** | Attempted against local `next start -p 3015`; Chrome remote debugging (`chrome://inspect/#remote-debugging` / `DevToolsActivePort`) was not active on host machine |

---

## 2. Automated Test Coverage Breakdown (`29 / 29` Passing)

### 2.1 Capability, Validation & Scoring Invariants (`tests/capabilities-and-scoring.test.ts` — 6 tests)
1. **Authoritative 50-Market Capability Configuration:** Verifies `SUPPORTED_MARKETS_COUNT === 50`, tier distribution (`16` Tier-1, `12` Tier-2, `12` Tier-3, `10` Tier-4), `SUPPORTED_PLATFORMS`, `SUPPORTED_REGIONS`, and `scoringMethodologyVersion === "1.0.0"`.
2. **Input Schema Validation (`SingleScanRequestSchema` & `BatchScanJobRequestSchema`):** Verifies normalization/deduplication of valid inputs (`" nl "` → `"NL"`), support for full 50-country batches (fixing the legacy `max(28)` defect), and strict rejection (`400`) of unsupported country codes (`"ZZZ"`), invalid platforms (`"SmartTV"`, `[]`), and oversized topics (`>120` chars).
3. **Currency Formatting & Benchmark Provenance:** Verifies `Intl.NumberFormat` ISO currency formatting, `splitPaidAndBlendedInstallCosts` (`€1,500` Paid vs `€750` Blended), `BENCHMARK_LAST_UPDATED_ISO` (`2026-11-01`), 90-day freshness detection (`isBenchmarkDateStale`), and `third_party_estimate` vs `model_estimate` classification.
4. **Deterministic Scoring Formula & Boundary Math (`v1.0.0`):** Verifies exact weight sum (`5+4+3+3+3+2 = 20`), exact decision boundaries (`40` → `No-Go`, `49` → `No-Go`, `50` → `Tier 2 Hold`, `70` → `Tier 2 Hold`, `71` → `Tier 1 Go`), Kill-Switch 1 (`organic === 1` caps raw `88` to `49`), Kill-Switch 1 + 2 combined, and missing-data floor (`undefined`/`null`/`NaN` dimensions floor to `1/5` and populate `missingDimensions`, preventing neutral `3/5` inflation).
5. **Job State Machine Transitions:** Verifies allowed transitions (`queued -> running -> completed | completed_with_errors | cancelled`, `failed -> queued`) and throws on illegal transitions (`completed -> running`, `completed -> cancelled`).
6. **Harvester Resilience (`FetchSession`):** Verifies transient `HTTP 503` recovery via exponential backoff + `Retry-After` and per-host circuit breaking (`circuitBreakerThreshold`) after repeated permanent `403` errors.

### 2.2 API, RBAC, Share Links & Durable Jobs Integration (`tests/api-and-jobs-integration.test.ts` — 4 end-to-end integration suites)
Runs against isolated in-memory SQLite databases initialized with Drizzle migrations `0000`–`0005`:
1. **API Validation, Tier Parity & Idempotency:** Verifies `GET /api/scans` returns all 4 tiers (`16 + 12 + 12 + 10 = 50`), `POST /api/scans` rejects `"ZZZ"` and `"WatchOS"` with `HTTP 400`, and duplicate `idempotencyKey` submissions return `deduplicated: true` with the original `scanId`.
2. **Durable Multi-Country Job Lifecycle:** Verifies `createOrReuseScanJob` deduplication, 1-country-per-step execution (`NL` succeeds, `DE` fails, `UK` succeeds → `completed_with_errors` preserving `NL` & `UK`), `retryFailedScanJobItems` (re-queues only `DE` without overwriting `NL`'s `scanId`), stale `running` lock recovery (`>90s`), and `cancelScanJob`.
3. **Workspace Isolation, RBAC, Share Links, Read-Only `GET`, & Private Sitemap:**
   - Cross-workspace `GET /api/scans/[scanId]` and `GET /api/jobs/[jobId]` return `HTTP 403`.
   - `read_only_client` role can read workspace scans (`200`) but is blocked (`403`) from `POST /api/scans/[scanId]/class-e`, `DELETE /api/scans/[scanId]`, and `POST /api/jobs`.
   - Expiring client share link (`POST /api/scans/[scanId]/shares` → `201`) grants external read + Markdown export (`Report Version: v2.0.0`, `Scoring Methodology: v1.0.0`), and immediate revocation (`DELETE /api/scans/[scanId]/shares`) blocks subsequent access (`403`).
   - `GET /api/scans/[scanId]` performs zero D1 mutations on `top5_candidates`.
   - `sitemap()` outputs `54` public entries only (`0` `/results/` or `/v/` private leaks).
4. **Capabilities, Workspace Cookie Session, Jobs HTTP Actions, OpenAPI & Security Headers:** Verifies `GET /api/capabilities`, `POST/GET /api/workspace` (`HttpOnly; SameSite=Lax; Secure` signed cookie + admin-only audit log visibility), `POST /api/jobs` + `POST /api/jobs/[jobId]` (`cancel`), `GET /api/openapi.json` (`OpenAPI 3.1.0`), and `next.config.ts` security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Permissions-Policy`, `Content-Security-Policy: frame-ancestors 'none'`).

### 2.3 Domain, Harvester, Privacy & UI/Accessibility Suites (19 tests across existing + expanded files)
- `tests/country-agnostic-50-markets.test.ts` (5 tests): 50-country pack integrity, dynamic market fallback, localized economics, zero hardcoded site filters, and 50 programmatic SEO `/markets/[country]` profiles.
- `tests/scoring-and-pii.test.ts` (4 tests): Deterministic PII scrubbing (emails, IBANs, phones, handles), scoring math, IDEO DVF separation, and transparency report builder.
- `tests/categories-and-urls.test.ts` (5 tests): Category classifier accuracy, dynamic theme slug derivation, public URL safety checks, and non-repeating Top 5 categories.
- `tests/ui-consistency-and-links.test.ts` (4 tests): Static internal link verification across all `.tsx` files, `/markets/[slug]` coverage, semantic `<h1>` + `min-h-[44px]` touch targets on every page, SSR initial-scan hydration parity (`force-dynamic`), ARIA roles (`role="status"`, `role="alert"`, `aria-pressed`), lazy-loaded secondary workspace panels, and split Paid/Blended benchmark provenance.
- `tests/workers-fetch-session.test.ts` (1 test): Outbound concurrency semaphore and request-budget enforcement.

---

## 3. Browser E2E Status & How to Run Live Chrome Inspection

During Phase 8, a local production server (`next start -p 3015`) was started and the `browser` subagent (`1deb0f12-86f3-453d-95fb-f8254a85ccc5`) was invoked to execute desktop (`1280×800`), tablet (`768×1024`), and mobile (`390×844`) visual and interactive checks. The `chrome_devtools` MCP server returned:

```text
Could not connect to Chrome. Check if Chrome is running and remote debugging is enabled by going to chrome://inspect/#remote-debugging.
Cause: Could not find DevToolsActivePort for chrome at /Users/sardarkhan/Library/Application Support/Google/Chrome/DevToolsActivePort
```

To run interactive Chrome visual QA at any time before production deployment:
1. Open Google Chrome and enable remote debugging at `chrome://inspect/#remote-debugging`.
2. Start the production preview (`npm run start`) or ask the agent to resume the browser QA verification.

---

## Live Smoke Results (2026-11-27, Current Live Version `a8562821-c1fa-43f0-8d2b-689acc614f9f`)

- `/` HTTP `200`, SSR saved-scan count matches D1 (`2` scans, no `0 → 2` flash); security headers (`X-Frame-Options: DENY`, `CSP frame-ancestors 'none'`, `Permissions-Policy`, `X-Content-Type-Options: nosniff`) verified live.
- `/api/capabilities` HTTP `200` (`50` markets: `16/12/12/10`, `scoringMethodologyVersion: "1.0.0"`); `/api/scans` returns all 4 tiers + preserves existing production scans.
- `/sitemap.xml` returns `54` public URLs (`0` `/results/` or `/v/` leaks); `/api/openapi.json` documents `/api/capabilities` and `/api/jobs`.
- **Production Auth Verification:** Forged cookie signed with `DEV_FALLBACK_SIGNING_KEY` rejected by live Worker and reverted to `ws_default`, confirming `WORKSPACE_AUTH_SECRET` is active. Cross-workspace job read returns HTTP `403`.
- **Live NL Harvester & Circuit Breaker Verification (`Web / SaaS`, no Serper key):** `20` queries executed, `19` live items collected (`githubHits: 15`, `openDataHits: 3`, `hackerNewsHits: 2`), status `completed_with_errors` with clear provider diagnostics (`news.google.com` circuit-broken at `3` failures after upstream `503`/`AbortError` on Cloudflare egress IPs; `api.stackexchange.com` `400`; `api.pullpush.io` `429`). Temporary `ws_smoketest` records purged from remote D1.
- **Dependency Audit (`npm audit --omit=dev`):** `0` critical, `1` high, `1` moderate, `0` low (`2` total).
- **Remaining QA Item:** Live Chrome visual/responsive (`1280px` / `768px` / `390px`) & Core Web Vitals check remains pending until `chrome://inspect/#remote-debugging` is enabled on the host browser.
