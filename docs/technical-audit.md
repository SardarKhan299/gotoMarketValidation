# Technical Audit — GTM Validation Engine

**Audit Date:** 2026-11-27  
**Production Target:** `https://gtm-validation-engine.sardar-khan299.workers.dev` (Cloudflare Workers Free Plan + Cloudflare D1 `gtm-engine-db`)  
**Repository Baseline Commit:** `66d0614` (`main`)

---

## 1. Architecture Summary

### 1.1 Frontend & Routing
- **Framework:** Next.js `15.5.29` (`package.json`: `"^15.3.0"`), App Router, React `19.0.0`, TypeScript `5.7+`.
- **Styling:** Tailwind CSS v4 (`@tailwindcss/postcss`, `@import "tailwindcss"` in `src/app/globals.css`), Lucide React icons (`lucide-react`). Design tokens (`--bg-canvas`, `--bg-surface`, `--border-subtle`, `--text-primary`, `--text-secondary`, `--accent-primary`) are partially defined in `src/app/globals.css`, while UI styling uses ad-hoc utility classes inline across large multi-thousand-line page files (`src/app/page.tsx` at 1,709 lines, `src/app/results/[scanId]/page.tsx` at 2,580 lines, `src/app/v/[slug]/page.tsx` at 797 lines).
- **Internationalization:** Custom client-side `LanguageContext` (`src/lib/i18n/`) supporting 24 locales with RTL detection (`ar`, `fa`, `ur`), defaulting to `"en"`.
- **App Router Pages:**
  - `/` (`src/app/page.tsx`): Static prerendered `"use client"` workspace housing launcher, saved scan history, market benchmarks table, and D1 live telemetry dashboard.
  - `/results/[scanId]` (`src/app/results/[scanId]/page.tsx`): Dynamic client-rendered scan report workspace (Top 5 candidates, Step 1 foundation, SEO/mobile cost matrix, evidence register, query audit logs, Class E hypothesis logger, validation pitch-kit drawer, Phase 5/6 tracker).
  - `/v/[slug]` (`src/app/v/[slug]/page.tsx`): Dynamic hosted Gate 2 validation landing page (exposure calculator, waitlist/deposit/concierge actions, 1-click GDPR deletion).
  - `/markets` (`src/app/markets/page.tsx`) & `/markets/[country]` (`src/app/markets/[country]/page.tsx`): Static / SSG directory & 50 programmatic SEO pages.
  - `/privacy` (`src/app/privacy/page.tsx`), `/terms` (`src/app/terms/page.tsx`), `/sitemap.ts`, `/robots.ts`, `/manifest.ts`, `/icon.tsx`, `/opengraph-image.tsx`.

### 1.2 Backend, APIs & Edge Runtime
- **Adapter & Runtime:** `@opennextjs/cloudflare` (`1.20.19`) compiling Next.js server functions into `.open-next/worker.js` and 108 static assets (`.open-next/assets`), deployed via `wrangler` (`4.168.0`) with `compatibility_date: "2025-03-01"`, `nodejs_compat`, and `global_fetch_strictly_public`.
- **API Route Handlers (`src/app/api/`):**
  - `GET / POST /api/scans`: Lists recent 30 scans (plus Tier-1 & Tier-2 lists only) or synchronously runs `executeAndPersistLiveScan`.
  - `POST /api/scans/auto-tier1`: Synchronously loops batches of 2 countries inside one HTTP request.
  - `GET /api/scans/[scanId]`: Reads scan report, repairs duplicate Top 5 categories on old scans on read, optionally writes CSV/MD exports to `EXPORTS_BUCKET` (unbound in `wrangler.jsonc`).
  - `POST /api/scans/[scanId]/class-e`: Logs internal hypotheses with `<= 10%` cap check.
  - `GET / PUT /api/execution`: Reads/upserts `execution_trackers` rows.
  - `POST / PATCH /api/validate`, `GET / DELETE /api/validate/[slug]`: Pitch kit page creation, visit/signup/deposit/concierge recording, optional Stripe Checkout session creation, 1-click GDPR lead deletion.
  - `POST /api/webhooks/stripe`: Verifies `stripe-signature` and promotes `pending_stripe` leads to `paid_stripe`.
  - `GET / POST /api/analytics`: Session rollup telemetry (`analytics_events`).
  - `GET /api/openapi.json`: OpenAPI 3.1.0 specification.
  - `GET /api/hello`: Residual scaffolding health endpoint returning `"Hello from vinext on Cloudflare Workers"`.

### 1.3 Database & Schema (`src/db/`)
- **Production DB:** Cloudflare D1 (`gtm-engine-db`, `a420329f-c1e7-4609-9d6e-0b7ce29258cc`, region `WEUR`).
- **Local Fallback DB:** `createLocalNodeSqliteD1Adapter()` (`src/db/index.ts`) wrapping `node:sqlite` (`DatabaseSync`) under `.wrangler/state/v3/d1`. Note: local adapter lazily creates an `INITIAL_MIGRATION_SQL` subset and relies on best-effort `ALTER TABLE` guards for later columns rather than executing `drizzle/*.sql` migrations.
- **ORM & Tables (`src/db/schema.ts`, 10 application tables, 5 migrations `0000`–`0004`):**
  - `country_packs`, `scans`, `evidence_items`, `query_execution_logs`, `top5_candidates`, `competitor_audits`, `validation_pages`, `validation_leads`, `analytics_events`, `execution_trackers`.
  - Indexes exist on primary lookup keys (`scans_country_code_idx`, `scans_created_at_idx`, `evidence_items_scan_id_idx`, `top5_candidates_scan_id_idx`, `validation_leads_page_idx`, `analytics_events_*_idx`, `execution_trackers_*_idx`).
  - Foreign keys enforce `ON DELETE CASCADE` from child tables to `scans.id`, `top5_candidates.id`, and `validation_pages.id`.

### 1.4 Live Research, Workers Budget & Scoring Engine
- **Live Harvesting (`src/lib/harvester/`):** Queries public endpoints (World Bank Open Data, Wikipedia, Hacker News Algolia, StackExchange, GitHub Issues, PullPush Reddit, Apple iTunes/RSS, Google Play HTML/F-Droid, Google News RSS, optional Google Serper). Managed via `workersFetch.ts` (`FetchSession`) enforcing a 5-connection semaphore and Workers subrequest budget (`34` harvesting + `10` competitor audits on Workers Free Tier).
- **Scoring (`src/lib/engine/evaluateBatch.ts`):** Preserves the exact weighted formula:
  - `(Pain × 5) + (WTP × 4) + (Frequency × 3) + (Whitespace × 3) + (Organic × 3) + (Urgency × 2)`, where each factor is clamped to `1..5` (max `20 × 5 = 100`, weight total `20`).
  - Kill-Switch 1: `organic === 1` caps `finalScore` at `49`.
  - Kill-Switch 2: `triggersLegalLiability === true` caps `finalScore` at `49`.
  - Verdict thresholds: `> 70` = `Tier 1 Go`, `50–70` = `Tier 2 Hold`, `<= 49` = `No-Go`.
  - Optional Gemini 2.5 Flash Map-Reduce (`GEMINI_API_KEY`) only enriches translation/normalization/4-pillar text & integer factor suggestions (`1..5`); final score calculation stays strictly deterministic via `calculateDeterministicScore()`.

---

## 2. Baseline Verification Results (Pre-Change)

| Check | Command / Target | Observed Result | Notes |
| :--- | :--- | :--- | :--- |
| TypeScript Check | `./node_modules/.bin/tsc --noEmit` | **PASS** (exit `0`) | Zero compiler errors |
| Unit / Integration Suite | `npm test` | **PASS** (`18 / 18`, `121.69ms`) | Compiled TS test suite in `tests/*.test.ts` |
| Production Next Build | `NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS="--use-bundled-ca" npm run build` | **PASS** (`69 / 69` pages) | Requires `--use-bundled-ca` in macOS sandbox |
| Live `/` Baseline (Read-Only) | `GET https://gtm-validation-engine.sardar-khan299.workers.dev/` | **HTTP 200** (`95,327` bytes) | **Defect Confirmed:** initial HTML renders `Saved Scans` badge = `0` (`initialBadge=0`) |
| Live `/api/scans` (Read-Only) | `GET https://gtm-validation-engine.sardar-khan299.workers.dev/api/scans` | **HTTP 200** (`scans=2`) | **Defect Confirmed:** returns `t1=16, t2=12, t3=0, t4=0` (only 28 markets) while `scans=2` contradicts `/` SSR `0` |
| Live `/markets` (Read-Only) | `GET https://gtm-validation-engine.sardar-khan299.workers.dev/markets` | **HTTP 200** (`306,016` bytes) | Renders all 50 Tier-1 to Tier-4 country cards |
| Live `/api/openapi.json` (Read-Only) | `GET https://gtm-validation-engine.sardar-khan299.workers.dev/api/openapi.json` | **HTTP 200** (`2,355` bytes) | **Defect Confirmed:** claims "Tier-1 or Tier-2 country" and "150–200" problems |

---

## 3. Prioritized Defect Register

### P0 — Critical / High-Risk Defects (Data Integrity, Security, Capability & Reliability)

1. **Country Capability Mismatch Across UI, API, OpenAPI, and Schema (`P0`):**
   - `GET /api/scans` (`src/app/api/scans/route.ts:40-58`) returns only `tier1Countries` (16) and `tier2Countries` (12) (`28` total), omitting `Tier-3` (12) and `Tier-4` (10) present in `seedCountryPacks.ts` (`50` total) and shown in `/`.
   - `POST /api/scans` accepts arbitrary unvalidated strings matching `/^[A-Z]{2,3}$/` (e.g., `"ZZZ"`), creating synthetic packs via `resolveDynamicCountryPack` rather than rejecting unsupported/invalid codes against an authoritative capability registry.
   - `POST /api/scans/auto-tier1` schema hardcodes `.max(28)` and filters only against `COUNTRY_PACK_SEEDS`, contradicting the UI button `"All 50"` (`src/app/page.tsx:776`).
2. **Initial Page State / Saved Scans Hydration Flash & Error Masking (`P0`):**
   - Production `GET /` renders SSR badge `0` (`initialBadge=0`), then client `useEffect` loads `scans=2` from `/api/scans`, causing a visible count jump (`0 → 2`) and popping in the `Latest:` link (`src/app/page.tsx:155-193, 393, 443`).
   - Network/API errors in `loadScans()` (`src/app/page.tsx:188`) are silently swallowed, rendering `"No scans yet."` identically for error states and true empty states.
3. **Zero Authentication, Tenant Isolation & Public Data Exposure (`P0`):**
   - Every scan writes hardcoded `userId: "workspace-owner"` (`src/lib/engine/runLiveScan.ts:76`).
   - No session/auth/authorization checks exist on `GET/POST /api/scans`, `GET /api/scans/[scanId]` (including CSV/Markdown exports), `PUT /api/execution`, `GET /api/analytics`, or `DELETE /api/validate/[slug]` (anyone knowing a slug + email can purge lead records).
   - `src/app/sitemap.ts:48-77` exposes private/workspace `/results/[scanId]` and `/v/[slug]` URLs publicly in `/sitemap.xml`.
4. **Synchronous Multi-Country Execution (`auto-tier1`) Exceeds Workers Limits (`P0`):**
   - `POST /api/scans/auto-tier1` runs 2 countries concurrently per wave inside one HTTP request (`~88` subrequests per wave), exceeding Cloudflare Workers Free Plan's **50 subrequest limit** and blocking on an open browser tab (`src/app/page.tsx:289-363` calls `/api/scans` serially per country in the client tab, so closing the browser tab aborts the batch!).
   - No idempotency key or duplicate-click prevention server-side on scan creation; no durable queued job/task state machine (`queued`, `running`, `completed_with_errors`, `cancelled`).
5. **Internal Error Leakage & Missing HTTP Security Headers (`P0`):**
   - API routes return raw `error.message` / stack details in `500` and `400` responses (`details: String(error)`).
   - `next.config.ts` sets only `X-Content-Type-Options` and `Referrer-Policy` (no `X-Frame-Options` / CSP `frame-ancestors`, no rate limiting on expensive `/api/scans` triggers).

### P1 — High-Priority Functional, Product & Evidence Defects

6. **Product Metadata & Volume Claim Drift (`P1`):**
   - `src/app/layout.tsx`, `src/lib/seo/siteConfig.ts`, `src/app/api/openapi.json/route.ts`, and `src/app/privacy/page.tsx` claim `"28 Tier-1 & Tier-2 markets"`, `"150–200"` / `"150–220"` problems, and fallback URL `https://gtm-validation-engine.workers.dev` (missing `.sardar-khan299`). On Workers Free Plan (34 harvesting subrequests), live scans typically harvest ~50–120 items (`105` in observed NL scan).
7. **Benchmark Provenance & Freshness Missing (`P1`):**
   - `MARKET_COST_BENCHMARKS` (`src/lib/engine/marketingEconomics.ts`) stores hardcoded country planning estimates (CPC, CPI, CPM, launch budgets) without `observedVsEstimated`, `source`, `period`, `lastUpdated`, or freshness policy indicators in UI tables (`src/app/page.tsx`, `/markets`). Fallback benchmarks for unlisted codes synthesize values silently without labeling them as model estimates.
8. **Duplicate Category Repair Side Effect on `GET` (`P1`):**
   - `GET /api/scans/[scanId]` (`src/app/api/scans/[scanId]/route.ts:116-166`) mutates (`DELETE` / `UPDATE`) D1 `top5_candidates` rows inside a `GET` handler instead of keeping `GET` strictly read-only/idempotent.
9. **Scoring Missing-Data Floor & Local DB Migration Divergence (`P1`):**
   - `calculateDeterministicScore` clamps inputs to `1..5` without distinguishing "observed 1/5" vs "missing/no data", and `buildDynamicCandidateFromCluster` floors `pain`, `wtp`, `frequency`, `whitespace`, `organic`, `urgency` to `>= 2` (or `>= 3` for organic/whitespace/urgency) even when sparse clusters lack evidence.
   - `createLocalNodeSqliteD1Adapter()` (`src/db/index.ts`) duplicates DDL inline instead of applying `drizzle/*.sql` consistently.
10. **UI/UX Clutter, Navigation & Missing Recovery States (`P1`):**
    - Homepage `/` dumps all 50 countries + batch checkboxes into one dense grid without country search, region filter, or removable selected chips; blends overview, launcher, history, benchmarks, and analytics into one monolithic client component (`1,709` lines) with a redundant 4th `"All Platforms"` button next to `"Select All"`.
    - `results/[scanId]/page.tsx` is a `2,580`-line monolith; no dedicated Reports view, Settings/workspace view, or retry/error UI on several sub-panels; `/api/hello` still advertises `"vinext"`.
    - Scan submission / batch queue lacks an explicit review & usage/limitation confirmation step.

### P2 — Medium-Priority Performance, SEO & Code Health

11. **Monolithic Client Bundles & Re-renders (`P2`):** `src/app/page.tsx` (`21.4 kB` route, `1,709` LOC) and `src/app/results/[scanId]/page.tsx` (`17.7 kB` route, `2,580` LOC) bundle all tabs/modals/tables eagerly instead of code-splitting modular subviews.
12. **Unbounded Queries & Per-Row Seeding Inserts (`P2`):** `ensureCountryPacksSeeded(db)` executes 50 sequential `INSERT ... ON CONFLICT DO UPDATE` round trips on `GET /api/scans` and every `POST /api/scans`, adding latency to every request even when `country_packs` is already seeded.
13. **Accessibility & Mobile Density (`P2`):** Country grid checkboxes (`h-3.5 w-3.5` inside nested clickable divs), tier filter buttons (`py-1`), and wide benchmark tables rely on `overflow-x-auto` without responsive mobile row cards.
