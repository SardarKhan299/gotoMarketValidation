# Performance & Runtime Optimization Report

**Application:** GTM Validation Engine  
**Runtime Target:** Cloudflare Workers (`@opennextjs/cloudflare` `1.20.19` + Next.js `15.5.29` + Cloudflare D1 SQLite)  
**Measurement Date:** 2026-11-27

---

## 1. Client Bundle & First-Load JS Before vs After

Measured directly from `next build` / `opennextjs-cloudflare build` output:

| Route | Baseline Size (Phase 0) | Baseline First Load JS | Optimized Size (Phase 8) | Optimized First Load JS | Delta |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`/` (Workspace Home)** | `21.4 kB` | `142 kB` | **`12.4 kB`** | **`125 kB`** | **`-9.0 kB` route (`-42%`) / `-17 kB` First Load** |
| **`/markets` & `/markets/[country]` (50 pages)** | `191 B` | `124 kB` | **`193 B`** | **`108 kB`** | **`-16 kB` First Load (`-13%`)** |
| **`/privacy` & `/terms`** | `191 B` | `124 kB` | **`193 B`** | **`108 kB`** | **`-16 kB` First Load (`-13%`)** |
| **`/v/[slug]` (Gate 2 Pilot Page)** | `7.05 kB` | `128 kB` | **`7.05 kB`** | **`120 kB`** | **`-8 kB` First Load** |
| **`/results/[scanId]` (Dossier Report)** | `19.2 kB` | `140 kB` | **`20.2 kB`** | **`133 kB`** | **`-7 kB` First Load** |
| **Shared JS Baseline** | `102 kB` | — | **`103 kB`** | — | `+1 kB` |

### Key Bundle Optimizations Applied
1. **Dynamic Code-Splitting (`next/dynamic`):** Deferred non-default workspace panels (`CountrySelector`, `MarketInspectorPanel`, `BenchmarksTable`, `ReportsAndSharesView`, `WorkspaceSettingsView`) out of the initial `/` bundle so the 50-country pack dictionary (`seedCountryPacks.ts`) and marketing economics table (`marketingEconomics.ts`) only load when the user enters **New Research**, **Benchmarks**, **Reports**, or **Settings**.
2. **Pure Constant Extraction (`src/lib/capabilities/constants.ts`):** Decoupled `AppShell.tsx` from `seedCountryPacks.ts` so every static/SEO route (`/markets`, `/markets/[country]`, `/privacy`, `/terms`) dropped `16 kB` of unnecessary client JavaScript.

---

## 2. Server, Database & Hydration Optimizations

| Bottleneck Identified in Phase 0 Audit | Before | After | Impact |
| :--- | :--- | :--- | :--- |
| **`ensureCountryPacksSeeded(db)` per API request** | Executed **50 sequential `INSERT ... ON CONFLICT DO UPDATE` D1 round-trips** on cold isolate requests (`GET /api/scans`, `POST /api/scans`). | Checks `SELECT COUNT(*) FROM country_packs` first; skips seeding when `count >= 50`, caches seeded DB instances in a `WeakSet`, and batches initial inserts in 6-row chunks (`src/db/index.ts`). | Reduces D1 queries per cold isolate from **50 writes → 1 lightweight `COUNT(*)` read** (`0` queries on warm isolate). |
| **SSR vs Client Hydration Mismatch on `/`** | Root `/` rendered static `Saved Scans: 0` on SSR, then fetched `/api/scans` client-side and flashed `0 → 2` after hydration. | Converted `src/app/page.tsx` to an async Server Component (`force-dynamic`) reading workspace-scoped scans and recent jobs directly from D1 on initial render. | **Zero `0 → N` badge flash**, zero redundant mount waterfall for initial overview metrics. |
| **Unbounded `GET /api/analytics` Query** | `SELECT * FROM analytics_events` loaded the entire table into Worker V8 isolate memory (128 MB cap). | Replaced with `SELECT COUNT(*)` for exact total + bounded `LIMIT 2000` descending window (`src/app/api/analytics/route.ts`). | Bounds Worker memory and D1 row reads under long-term traffic growth. |
| **`GET /api/scans/[scanId]` Write-on-Read** | Issued `DELETE` mutations against `top5_candidates` inside a `GET` handler to clean duplicate rank rows. | Pure in-memory deduplication by `rank` during `GET` (`src/app/api/scans/[scanId]/route.ts`). | Eliminates write contention on read-only report views and shared client links. |
| **Multi-Country Batch Worker Timeouts** | Running multiple countries inside a single HTTP call risked exceeding Cloudflare Workers' 50-subrequest limit per invocation. | Added durable `scan_jobs` + `scan_job_items` (`src/lib/engine/jobRunner.ts`) executing **1 country per Worker invocation** (`34` harvest + `10` competitor subrequest cap, `5` concurrent sockets, transient backoff + per-host circuit breaker). | Scales cleanly from 1 to 50 countries on Cloudflare Workers Free & Paid tiers without subrequest crashes. |
| **Composite D1 Indexes (`0005_production_foundations.sql`)** | Unindexed workspace/idempotency lookups. | Added `scans_workspace_started_idx`, `scans_idempotency_idx`, `scan_jobs_workspace_idx`, `scan_jobs_idempotency_idx`, `scan_job_items_job_idx`, `workspace_shares_token_idx`, and `security_audit_ws_idx`. | Keeps workspace dashboard, deduplication, and share-token verification `O(log N)`. |
