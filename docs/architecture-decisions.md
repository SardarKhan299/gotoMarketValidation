# Architecture Decisions — GTM Validation Engine

## ADR-001: Single Authoritative Server-Side Capability Registry (`src/lib/capabilities/markets.ts`)
- **Context:** Earlier versions had drift between UI (`50` countries), `GET /api/scans` (`28` countries across Tiers 1–2 only), `POST /api/scans` (accepting arbitrary `/^[A-Z]{2,3}$/` strings), and `POST /api/scans/auto-tier1` (`.max(28)`).
- **Decision:** Centralize all 50 market capabilities, supported platforms (`Web / SaaS`, `Android`, `iOS`), regions, runtime subrequest limits, and Zod input schemas in `src/lib/capabilities/markets.ts`, exposed via `GET /api/capabilities` and enforced in every scan/job endpoint.
- **Consequences:** Unsupported country codes (e.g., `"ZZZ"`) and platforms are deterministically rejected with HTTP `400`, while `GET /api/scans`, OpenAPI, SEO pages, and UI selectors remain strictly synchronized.

## ADR-002: Dynamic SSR State Hydration on `/` to Eliminate Count Contradictions
- **Context:** Prerendered client-only `/` rendered `Saved Scans 0` on initial HTML load even when D1 stored completed scans (`scans=2`), and masked network errors as `"No scans yet."`.
- **Decision:** Convert `src/app/page.tsx` into a dynamic Server Component (`export const dynamic = "force-dynamic"`) that verifies the signed `HttpOnly` workspace session cookie and queries initial `scans` and `scan_jobs` from D1 before streaming HTML to `<WorkspaceDashboard />`.
- **Consequences:** Server and client states never contradict on initial load, and loading, empty, recoverable error, partial, and permission-denied states are distinct.

## ADR-003: D1-Backed Durable Scan Jobs (`scan_jobs` / `scan_job_items`) Within Workers Free Plan Constraints
- **Context:** Cloudflare Workers Free Plan caps external `fetch()` subrequests at **50 per Worker invocation** and limits concurrent outbound sockets to **6**, without Cloudflare Queues enabled on the account. Running multiple countries inside a single HTTP call exceeded 50 subrequests.
- **Decision:** Implement durable job records (`scan_jobs`, `scan_job_items`) in Cloudflare D1 with a validated state machine (`queued`, `running`, `completed`, `completed_with_errors`, `failed`, `cancelled`), idempotency keys, stale-lock recovery (`> 90s`), and **1-country-per-invocation step execution** (`POST /api/jobs/[jobId]` `{ action: "step" }`). Within each single-country step, `FetchSession` enforces a 5-socket semaphore and `34` harvest + `10` competitor subrequest budget.
- **Consequences:** Each Worker invocation stays safely under 50 subrequests; partial country/provider results persist in D1 across page refreshes; failed countries can be retried individually without erasing completed scans. Honest constraint documented: because Cloudflare Queues/Cron Workers are not bound on the Free tier, advancing remaining queued countries requires an active step caller (resumable at any time via `Continue queued steps` after closing/reopening a tab).

## ADR-004: Lightweight Signed `HttpOnly` Workspace Sessions & Hash-Stored Expiring Share Links
- **Context:** Previously all scans wrote `userId: "workspace-owner"` with zero server-side ownership, role checks, or share controls, and `sitemap.xml` leaked `/results/[scanId]` URLs publicly.
- **Decision:** Implement Web-Crypto `HMAC-SHA256` signed `HttpOnly` workspace cookies (`gtm_ws_session`) supporting `owner`, `admin`, `researcher`, and `read_only_client` roles (`src/lib/security/session.ts`), defaulting seamlessly to `ws_default` (`owner`) so existing production data remains accessible while enabling isolated client workspaces (`ws_<id>`) and SHA-256 hashed, expiring, revocable read-only share tokens (`workspace_shares`).
- **Consequences:** Cross-workspace reads/writes/exports return HTTP `403`; read-only clients cannot mutate data; share links can be revoked immediately; private scan/pilot URLs are excluded from `sitemap.xml`.

## ADR-005: Read-Only `GET` Idempotency & Preserved Scoring Formula (`v1.0.0`)
- **Context:** `GET /api/scans/[scanId]` previously executed `DELETE`/`UPDATE` queries on `top5_candidates` when repairing legacy category duplicates.
- **Decision:** Perform legacy Top-5 category deduplication purely in memory during `GET`, and preserve the exact weighted scoring formula `(Pain×5)+(WTP×4)+(Frequency×3)+(Whitespace×3)+(Organic×3)+(Urgency×2)` (`>70` Go, `50–70` Hold, `<=49` No-Go, Kill-Switches 1 & 2) under explicit `SCORING_RULE_VERSION = "1.0.0"`, with missing dimensions defaulting strictly to `1/5`.
