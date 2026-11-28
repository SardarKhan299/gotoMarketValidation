# Deployment & Rollback Runbook — GTM Validation Engine

**Production Worker:** `gtm-validation-engine`  
**Production URL:** `https://gtm-validation-engine.sardar-khan299.workers.dev`  
**Last Live Production Version ID (Prior to Pending Deploy):** `46824ed5-240b-46b4-a288-0d9bb145a0db`

---

## 1. Pre-Deployment Checklist

1. **Type Check & Automated Suite:**
   ```bash
   ./node_modules/.bin/tsc --noEmit
   npm test
   ```
2. **Build Next.js + OpenNext Bundle:**
   ```bash
   NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS="--use-bundled-ca" ./node_modules/.bin/opennextjs-cloudflare build
   ```
3. **Preview / Dry-Run Verification:**
   ```bash
   ./node_modules/.bin/wrangler deploy --dry-run
   ```
   Or local preview server:
   ```bash
   npm run preview
   ```
4. **Database Backup & Additive Migration (`0005_production_foundations.sql`):**
   - Capture D1 Time Travel bookmark & SQL export (`docs/backup-and-recovery.md`).
   - Apply additive migration `drizzle/0005_production_foundations.sql`:
     ```bash
     ./node_modules/.bin/wrangler d1 migrations apply gtm-engine-db --remote
     ```
5. **Verify Secrets (Optional / Production Hardening):**
   ```bash
   ./node_modules/.bin/wrangler secret put WORKSPACE_AUTH_SECRET
   # Optional integrations:
   # ./node_modules/.bin/wrangler secret put GEMINI_API_KEY
   # ./node_modules/.bin/wrangler secret put SERPER_API_KEY
   # ./node_modules/.bin/wrangler secret put STRIPE_SECRET_KEY
   # ./node_modules/.bin/wrangler secret put STRIPE_WEBHOOK_SECRET
   ```

---

## 2. Production Deployment Command (Requires Explicit Authorization)

```bash
./node_modules/.bin/wrangler deploy
```

### Post-Deploy Smoke Checks
Verify HTTP `200` across:
- `/` (verify `Saved Scans` SSR count matches `/api/scans` count — zero `0` flash)
- `/api/capabilities` (`totalSupportedMarkets: 50`)
- `/api/scans` (`tier1Countries: 16`, `tier2Countries: 12`, `tier3Countries: 12`, `tier4Countries: 10`, existing scans intact)
- `/markets` & `/markets/netherlands-saas-market-validation`
- `/api/openapi.json`, `/privacy`, `/terms`, `/sitemap.xml` (confirm zero `/results/` URLs in `sitemap.xml`)

---

## 3. Immediate Rollback Instructions

### 3.1 Worker Code Rollback (< 30 Seconds)
List recent deployed Worker versions and roll back traffic immediately to the previous known-good version (`46824ed5-240b-46b4-a288-0d9bb145a0db`):
```bash
./node_modules/.bin/wrangler deployments list
./node_modules/.bin/wrangler rollback 46824ed5-240b-46b4-a288-0d9bb145a0db --message "Rollback to pre-redesign Worker version"
```

### 3.2 Database Rollback (Only if Required)
Because `drizzle/0005_production_foundations.sql` is strictly additive (new nullable/defaulted columns and new tables `scan_jobs`, `scan_job_items`, `workspace_shares`, `security_audit_events`, `rate_limit_buckets`), rolling back the Worker code to `46824ed5-240b-46b4-a288-0d9bb145a0db` continues to work without dropping columns or losing new scans. If a point-in-time DB rollback is ever required, run:
```bash
./node_modules/.bin/wrangler d1 time-travel restore gtm-engine-db --bookmark=<PRE_DEPLOY_BOOKMARK>
```

---

## Production Deployment Record (2026-11-27)

- Pre-deploy D1 export: `backups/pre-phase9-2026-11-27.sql` (git-ignored, `354 KB`)
- `WORKSPACE_AUTH_SECRET` set via Wrangler secret (`WORKSPACE_SESSION_SECRET` removed); verified live that cookies signed with `DEV_FALLBACK_SIGNING_KEY` are rejected
- D1 migration `0005_production_foundations.sql` applied to remote `gtm-engine-db`
- Worker deployed:
  - Initial Phase 9 rollout: `b0883dec-78fd-495a-854e-479250191467`
  - Partial-provider warning fix: `734b63b9-a6a7-4f1f-b716-8fcfcdf696b4`
  - Harvester circuit breaker & Google News cap: `a8562821-c1fa-43f0-8d2b-689acc614f9f`
  - Zero-Cost 3-of-4 Feasibility Gate initial rollout: `03a407ee-c31b-4133-8dcb-38173e53b488`
  - **Current Live Version ID:** `2970c40b-94eb-4cef-a46b-9800869f554c` (Full Zero-Cost PDF Playbook parity: Web intent phrases, Similarweb <40% bounce check, iOS Suggested Bid × 2 CPI calculator, browser-assisted iTunes fallback, Top 3 1★–2★ complaints list, Android alphabet-soup & manual ASO gap, and Markdown/CSV export parity)
- Temporary `ws_smoketest` records purged from remote `gtm-engine-db`
- **Rollback target:** `./node_modules/.bin/wrangler rollback 46824ed5-240b-46b4-a288-0d9bb145a0db` (pre-redesign baseline) or `734b63b9-a6a7-4f1f-b716-8fcfcdf696b4` (previous Phase 9 build); migration `0005` is strictly additive and backward-compatible.
