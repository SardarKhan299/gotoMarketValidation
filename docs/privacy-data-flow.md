# Privacy & Data Flow — GTM Validation Engine

## 1. Data Categories & Flows

### 1.1 Public Market Research Evidence (`evidence_items`, `query_execution_logs`)
- **Inbound Sources:** Publicly accessible endpoints queried live at scan time (World Bank Open Data, Wikipedia, Hacker News Algolia, StackExchange, GitHub public issues, PullPush Reddit submissions, Apple App Store public RSS, Google Play/F-Droid public pages, Google News RSS, and optional Google Serper SERP snippets).
- **PII Minimization:** Before database insertion (and again if optional Gemini translation runs), `scrubPiiDeterministic()` (`src/lib/engine/evaluateBatch.ts`) masks:
  - Email addresses -> `[REDACTED_EMAIL]`
  - European/GCC IBANs -> `[REDACTED_IBAN]`
  - Phone numbers -> `[REDACTED_PHONE]`
  - Social `@handles` -> `@[REDACTED_USER]`
- **Limitations:** Regex scrubbing minimizes common personal identifiers in public forum/review text but cannot guarantee removal of unstructured names embedded in free-form prose.

### 1.2 Gate 2 Validation Leads & Deposits (`validation_leads`, `validation_pages`)
- **Collected Fields:** Visitor-submitted `email`, diagnostic calculator `exposure_score`, optional reservation amount (`deposit_cents`), `payment_status`, and `stripe_session_id` (when live Stripe Checkout is enabled).
- **Payment Card Data:** Never touches application servers or Cloudflare D1; handled exclusively on hosted `checkout.stripe.com` when `STRIPE_SECRET_KEY` is configured.
- **Right to Erasure (Art. 17 GDPR):** Visitors on `/v/[slug]` can trigger immediate self-service deletion via `DELETE /api/validate/[slug]`. The endpoint deletes matching `validation_leads` rows, enforces rate limiting (`8/min`), and logs only a truncated `SHA-256` hash of the email in `security_audit_events` (zero plaintext email retained in audit logs).

### 1.3 Workspace First-Party Telemetry (`analytics_events`)
- **Collected Fields:** Ephemeral per-tab `sessionStorage` random ID (`sess_...`, cleared when browser tab closes), route/section name, dwell seconds, coarse country code from Cloudflare `cf-ipcountry` header, device category (`Desktop`/`Tablet`/`Mobile`/`Bot`), UI language code, and UTM campaign tags.
- **No Cross-Site Tracking:** No third-party ad pixels, browser fingerprinting, raw IP addresses, or persistent cross-session tracking cookies are stored in `analytics_events`.

### 1.4 Optional Third-Party Sub-Processors
- **Cloudflare Workers & D1 (`WEUR` region):** Compute execution and encrypted-at-rest SQLite persistence.
- **Google Gemini API (`@google/genai`, optional):** Receives PII-scrubbed public excerpts only when `GEMINI_API_KEY` is configured.
- **Serper.dev (optional):** Receives country/topic search queries only when `SERPER_API_KEY` is configured.
- **Stripe (optional):** Processes refundable deposit checkouts when `STRIPE_SECRET_KEY` is configured.

---

## 2. Retention & Deletion Controls
- **Saved Scans Cascade Deletion:** Deleting a scan via `DELETE /api/scans/[scanId]` (Workspace Owner/Admin) cascades via SQLite/D1 foreign keys (`ON DELETE CASCADE`) to `evidence_items`, `query_execution_logs`, `top5_candidates`, `competitor_audits`, `validation_pages`, `validation_leads`, `execution_trackers`, and `workspace_shares`.
- **Share Link Revocation:** Client share links expire automatically (`expires_at`, default 14 days, max 90 days) and can be revoked immediately (`revoked_at`).
