# Security Review — GTM Validation Engine

## 1. Controls Implemented

| Control Area | Implementation | Status |
| :--- | :--- | :--- |
| **Server-Side Input Validation** | Strict Zod schemas (`SingleScanRequestSchema`, `BatchScanJobRequestSchema`, `UpsertTrackerSchema`, `CreateShareSchema`, `DeleteLeadSchema`) validate country catalog membership, platform enums, string lengths, and integer bounds on every POST/PUT/PATCH/DELETE route. | Implemented & Tested |
| **Session & Role Authorization** | `HMAC-SHA256` signed `HttpOnly; SameSite=Lax; Path=/` cookie (`Secure` over HTTPS) verified in `src/lib/security/session.ts`. Server-side role checks enforce `owner`/`admin` (delete/share), `researcher` (scan/class-E/tracker write), and `read_only_client` (read/export only). | Implemented & Tested |
| **Workspace / Tenant Isolation** | `scans` and `scan_jobs` carry `workspace_id` (`scans_workspace_id_idx`, `scan_jobs_workspace_idx`). Cross-workspace reads, exports, cancellations, retries, Class-E writes, and deletes return HTTP `403`. | Implemented & Tested |
| **Secure Expiring & Revocable Share Links** | Raw share tokens (`sh_...`) are never stored in plaintext; only `SHA-256(token)` is persisted in `workspace_shares.token_hash`. Access checks enforce `revoked_at IS NULL` and `expires_at > now`. | Implemented & Tested |
| **Rate Limiting** | D1-backed sliding-window rate limiter (`rate_limit_buckets`) protects `POST /api/scans` (15/min), `POST /api/jobs` (20/min), `POST /api/scans/auto-tier1` (10/min), and `DELETE /api/validate/[slug]` (8/min), returning `429` + `Retry-After`. | Implemented |
| **Error Redaction & Secret Protection** | `sanitizePublicError()` strips SQLite/D1 internals, filesystem paths, and secret/key patterns from HTTP error responses. API keys (`GEMINI_API_KEY`, `SERPER_API_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `WORKSPACE_AUTH_SECRET`) are read server-side only; `/api/capabilities` exposes boolean configuration presence only. | Implemented |
| **Sitemap & Cache Privacy** | Removed `/results/[scanId]` and `/v/[slug]` from public `src/app/sitemap.ts`. Added `Cache-Control: private, no-store` on `/api/scans/[scanId]` (JSON, Markdown, CSV) and `/api/analytics` to prevent shared CDN caching of workspace data. | Implemented & Tested |
| **Security Headers & Webhook Auth** | `next.config.ts` sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and `Content-Security-Policy: frame-ancestors 'none'; base-uri 'self'; form-action 'self' https://checkout.stripe.com`. Stripe webhooks verify `stripe-signature` via `constructEvent`. | Implemented |
| **Security Audit Trail** | Sensitive actions (`scan_executed`, `scan_deleted`, `scan_job_created`, `scan_job_cancelled`, `share_link_created`, `share_link_revoked`, `report_exported_*`, `gdpr_lead_erasure_requested`) log non-PII records (email hashed via SHA-256) to `security_audit_events`. | Implemented |

---

## 2. Residual Risks & Operational Recommendations

1. **Production Signing Secret (`WORKSPACE_AUTH_SECRET`):**
   - **Provisioned in Cloudflare Production (`2026-11-27`):** Set as a 32-byte cryptographically random Wrangler secret on `gtm-validation-engine` (legacy `WORKSPACE_SESSION_SECRET` removed). Local development without `WORKSPACE_AUTH_SECRET` continues to use a deterministic dev fallback so unit/integration tests run out of the box.
2. **Dependency Vulnerability Audit (`npm audit --omit=dev`, `2026-11-27`):**
   - Result: `0` critical, `1` high, `1` moderate, `0` low (`2` total across transitive production dependencies). Review and patch during routine Next.js / `@opennextjs/cloudflare` minor upgrades.
3. **Identity Provider (IdP) Authentication:**
   - Current workspace switching (`/api/workspace`) is designed for single-team / operator-controlled client workspaces without user password registration. If untrusted public multi-user SaaS sign-ups are introduced later, gate `POST /api/workspace` behind Cloudflare Access (Zero Trust) or an OAuth/OIDC provider (e.g., Auth0 / Clerk).
4. **GDPR Badge Honesty:**
   - Replaced the ambiguous header `"GDPR Scrubbed"` claim with accurate, interactive help pills (`Cloudflare D1` & `PII Redacted`) clarifying that regex PII masking is a technical data-minimization control, not legal GDPR certification.
