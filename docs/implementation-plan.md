# Implementation Plan — GTM Validation Engine

This plan translates the Phase 0 audit (`docs/technical-audit.md` and `docs/feature-inventory.md`) into safe, incremental engineering phases tailored cleanly to Next.js 15 + OpenNext + Cloudflare Workers + Cloudflare D1.

---

## Sequencing Rules
1. Correctness, capability alignment, and data consistency first (Phase 1).
2. Honest, responsive, accessible SaaS UI/UX redesign second (Phase 2).
3. Durable scan orchestration, idempotency, and provider resilience third (Phase 3), respecting Cloudflare Workers Free Plan constraints (50 subrequests/invocation, stateless isolate runtime, D1 persistence).
4. Provenance, benchmark metadata/freshness, and scoring rule/boundary test completeness fourth (Phase 4).
5. Performance optimization, access/client workspace foundations, and security/ops hardening fifth (Phases 5–7).
6. Full unit/integration/E2E/responsive regression suite + preview verification before any production deploy authorization (Phases 8–9).

---

## Phase 1 — Product Capability & Data Consistency (Immediate Next Code Step)
- **Authoritative Capability Registry (`src/lib/capabilities/markets.ts`):**
  - Single server-side source of truth exposing all 50 configured countries (code, ISO2, name, tier `1..4`, region, currency, locale/gl/hl, supported status, supported platforms `["Web / SaaS", "Android", "iOS"]`, provider capability notes, Workers Free vs Paid scan depth note).
  - Restrict `POST /api/scans` & batch creation cleanly to validated capability codes (or explicit validated dynamic-market mode if supported, returning structured `400` errors for invalid/unsupported codes or platforms).
  - Fix `GET /api/scans` to return `markets` + `tier1Countries`..`tier4Countries` + capability summary from the authoritative registry.
  - Fix `POST /api/scans/auto-tier1` max batch validation vs actual Workers constraint (either step-by-step durable job endpoint in Phase 3 or bounded server batch).
- **Eliminate Saved-Scan SSR/Client Contradiction (`src/app/page.tsx` + Server Wrapper):**
  - Load initial `scans` and capability metadata on the server (or convert `/` to Server Component page passing initial DB snapshot + explicit `initialFetchStatus` into Client WorkspaceShell) so initial HTML never flashes `0` when 2 scans exist in D1.
  - Enforce 4 distinct data states everywhere: `loading`, `empty` (only on `res.ok && rows.length === 0`), `error` (recoverable retry UI), and `ready`.
- **Align All Product Metadata:**
  - Update `src/app/layout.tsx`, `src/lib/seo/siteConfig.ts`, `src/app/api/openapi.json/route.ts`, `src/app/privacy/page.tsx`, `src/app/api/hello/route.ts`: align market count (`50 Tier-1 to Tier-4 countries`), truthful harvest volume expectations (e.g., `live multi-source evidence across up to 34 prioritized Workers endpoints per scan` rather than guaranteeing `150–200`), and production canonical URL `https://gtm-validation-engine.sardar-khan299.workers.dev`.

## Phase 2 — UI/UX Redesign
- **Design Tokens & Reusable UI Primitives (`src/components/ui/`):** Clean typography, consistent border/surface tokens, accessible status banners (`Loading`, `Empty`, `Error + Retry`, `Partial`), semantic tables + mobile row cards, `>= 44x44px` interactive controls.
- **Clean Navigation Architecture:** Organize primary navigation into implemented sections only (`Overview`, `New Research`, `Saved Scans`, `Market Intelligence`, `Costs & CPI`), plus direct scan `Reports` inside scan views (and `Workspace & Limits` settings/transparency drawer if applicable — never empty stub tabs).
- **Overview First View:** Show real recent activity, active/failed/completed scan status summary backed by D1, and clear "New Research" CTA without dumping all 50 countries & config forms onto the root landing fold.
- **3-Step Guided Research Builder:**
  - *Step 1 — Define Research:* Topic/idea, optional customer & objective.
  - *Step 2 — Markets & Platforms:* Searchable country picker (name + ISO code), tier & region filters, clear selected/unselected chips with remove buttons, explicit batch queue vs single scan distinction, independent `Web / SaaS`, `Android`, `iOS` toggles with one `Select all`.
  - *Step 3 — Review & Start:* Explicit confirmation summary showing selected markets/platforms, real execution behavior (live public portals vs optional API keys), known Workers subrequest limits, duplicate submission lock, and unambiguous button labels (`Start research for NL` / `Start research batch (N markets)`).
- **Tables & Benchmarks:** Make `Costs & CPI` default in market inspector; add explicit Paid vs Blended install fields; add accessible explanations for `D1`, `Evidence Classes A–E`, and `GDPR PII Scrubbing`; responsive mobile cards instead of crammed wide tables.

## Phase 3 — Research Execution Reliability & Durable Jobs
- **Honest D1 Durable Job Orchestration (No Fake Queues):**
  - Because `wrangler.jsonc` runs Cloudflare Workers Free Plan (without Cloudflare Queues subscription), design **D1-backed Scan Jobs (`scan_jobs` & `scan_job_items` tables via additive Drizzle migration)** with explicit state machine (`queued` -> `running` -> `completed` | `completed_with_errors` | `failed` | `cancelled`), `idempotency_key` deduplication, per-country step checkpoints, stale-lock recovery (`updated_at`), and server-driven chunked execution (`/api/jobs/[jobId]/step` or single-country Worker sub-invocations + resume on reload) — clearly documenting that single-country Workers execution runs per invocation and multi-country batches persist job progress in D1 so reloading or reopening recovers/resumes without losing finished markets!
  - Fix `GET /api/scans/[scanId]` so reads are strictly idempotent (never mutate D1 inside a `GET`).
  - Isolate provider errors cleanly in `workersFetch.ts` (`completed_with_errors` / `partial` status telemetry + retry-after respect + bounded retries on transient `429`/`503` without retrying permanent `400`/`401`/`403`).

## Phase 4 — Evidence Quality, Benchmark Provenance & Scoring Tests
- **Source Provenance:** Persist `retrievedAt`, `sourceTitle`, `sourceType` (`verified_source_fact` / `observed_market_data` / `model_estimate`), and deduplicated normalized source host/URL keys.
- **Benchmark Provenance Metadata:** Annotate every CPC/CPI/CPM benchmark with `currency`, `platform`, `channel`, `period`, `source`, `status: "planning_estimate"`, `lastUpdated`, and UI badges so planning benchmarks are never presented as live measured ad telemetry.
- **Scoring Engine Verification:** Preserve exact formula `(Pain*5)+(WTP*4)+(Freq*3)+(White*3)+(Org*3)+(Urg*2)` and thresholds (`>70`, `50–70`, `<=49`). Add `SCORING_RULE_VERSION = "1.0.0"`, document missing-data handling explicitly, and add unit tests covering every dimension, boundary (`49`, `50`, `70`, `71`), both kill-switches, and missing-data inputs.

## Phase 5 — Performance Improvements
- **Frontend:** Extract `OverviewView`, `ResearchWizard`, `SavedScansView`, `BenchmarksView`, `ResultsWorkspace` modular components to cut initial JS bundle and unnecessary re-renders; debounce search inputs; paginate/memoize heavy tables cleanly.
- **Backend & DB:** Guard `ensureCountryPacksSeeded(db)` with an in-isolate check + single `SELECT COUNT(*)` or batched chunked upsert instead of 50 sequential inserts on every request; ensure bounded `LIMIT`s on `/api/analytics` and `/api/scans`; measure local & Workers preview P95 latencies cleanly (`docs/performance-report.md`).

## Phase 6 & 7 — Client-Ready Access Controls, Security & Operational Docs
- **Workspace Access & Security Baseline:** Because no external IdP/login system exists yet, implement lightweight **signed HttpOnly workspace session cookies / share tokens (`HMAC-SHA256` with server secret / Workers fallback warning)** + server-side `workspaceId` / `userId` ownership scoping on scan reads, exports, mutations, and revocable expiring share links (`/results/[scanId]?share=...`), remove private workspace URLs from public `sitemap.xml`, sanitize all error responses (no raw SQL/stack leakage), enforce CSP/HSTS/X-Frame headers, add rate limiting on `POST /api/scans`, and complete `docs/security-review.md`, `docs/privacy-data-flow.md`, `docs/backup-and-recovery.md`.

## Phase 8 & 9 — Automated QA, Docs & Staging Verification
- Expand Node test suite across capability validation, job state machine, idempotency, scoring boundaries, provenance, auth/tenant isolation, API integration, responsive/accessibility checks, and end-to-end flows (`docs/testing-report.md`).
- Generate `docs/architecture-decisions.md`, `docs/performance-report.md`, `docs/deployment-and-rollback.md`.
- Verify build, tests, and local Workers preview (`wrangler dev` / `opennextjs-cloudflare preview`), then report exact results and wait for explicit production deployment authorization.
