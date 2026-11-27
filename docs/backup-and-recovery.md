# Backup & Recovery Procedure — Cloudflare D1 (`gtm-engine-db`)

**Database Name:** `gtm-engine-db`  
**Database ID:** `a420329f-c1e7-4609-9d6e-0b7ce29258cc`  
**Primary Region:** `WEUR`

---

## 1. Pre-Migration Mandatory Backup

Before applying any schema migration (`drizzle/*.sql`) to production Cloudflare D1:

### 1.1 Export Full SQL Dump Locally
```bash
./node_modules/.bin/wrangler d1 export gtm-engine-db --remote --output=./backups/gtm-engine-db-$(date +%Y%m%d-%H%M%S).sql
```
*(Ensure `backups/` is never committed to git if real lead emails exist.)*

### 1.2 Record Cloudflare D1 Time Travel Bookmark
Cloudflare D1 maintains automatic point-in-time **Time Travel** history (7 days on Workers Free plan, 30 days on Workers Paid plan). Capture the exact bookmark prior to migration:
```bash
./node_modules/.bin/wrangler d1 time-travel info gtm-engine-db
```
Record both the ISO timestamp and bookmark hash in deployment notes.

---

## 2. Applying Additive Migrations Safely

All schema changes must be **additive** (`CREATE TABLE`, `CREATE INDEX`, `ALTER TABLE ... ADD COLUMN` with constant defaults or nullable columns) so existing rows and running Worker versions remain compatible.

1. Test migration locally first:
   ```bash
   npm test
   ```
2. Apply SQL migration to remote D1 only after backup verification:
   ```bash
   ./node_modules/.bin/wrangler d1 migrations apply gtm-engine-db --remote
   ```
3. Verify table and row counts post-migration:
   ```bash
   ./node_modules/.bin/wrangler d1 execute gtm-engine-db --remote --command "SELECT COUNT(*) AS scans_count FROM scans;"
   ```

---

## 3. Recovery Procedures

### Option A — Point-in-Time Restore via D1 Time Travel (Fastest)
Restore `gtm-engine-db` to the pre-migration bookmark or timestamp:
```bash
# Using captured bookmark:
./node_modules/.bin/wrangler d1 time-travel restore gtm-engine-db --bookmark=<BOOKMARK_ID>

# Or using UTC timestamp prior to incident:
./node_modules/.bin/wrangler d1 time-travel restore gtm-engine-db --timestamp=2026-11-27T05:00:00Z
```

### Option B — Full SQL Dump Import
If restoring into a fresh replacement D1 database or recovering from an exported `.sql` file:
```bash
./node_modules/.bin/wrangler d1 execute gtm-engine-db --remote --file=./backups/gtm-engine-db-<TIMESTAMP>.sql
```
