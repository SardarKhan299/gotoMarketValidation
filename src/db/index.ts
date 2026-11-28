import { getCloudflareContext } from "@opennextjs/cloudflare";
import { sql } from "drizzle-orm";
import { drizzle, type DrizzleD1Database } from "drizzle-orm/d1";
import * as schema from "./schema";
import { COUNTRY_PACK_SEEDS } from "./seedCountryPacks";

export type AppDb = DrizzleD1Database<typeof schema>;

const INITIAL_MIGRATION_SQL = `
CREATE TABLE IF NOT EXISTS country_packs (
  code text PRIMARY KEY NOT NULL,
  name text NOT NULL,
  language text NOT NULL,
  currency text NOT NULL,
  gl text NOT NULL,
  hl text NOT NULL,
  app_store_country_code text NOT NULL,
  subreddits_json text NOT NULL,
  complaint_and_forum_domains_json text NOT NULL,
  regulatory_domains_json text NOT NULL,
  macro_stats_domains_json text NOT NULL,
  competitor_intelligence_domains_json text NOT NULL,
  native_pain_queries_json text NOT NULL,
  top_ios_app_ids_json text NOT NULL,
  created_at text DEFAULT (CURRENT_TIMESTAMP) NOT NULL
);
CREATE TABLE IF NOT EXISTS scans (
  id text PRIMARY KEY NOT NULL,
  user_id text DEFAULT 'default-user' NOT NULL,
  country_code text NOT NULL,
  country_name text NOT NULL,
  platforms_json text NOT NULL,
  status text DEFAULT 'running' NOT NULL,
  total_collected integer DEFAULT 0 NOT NULL,
  created_at text DEFAULT (CURRENT_TIMESTAMP) NOT NULL
);
CREATE TABLE IF NOT EXISTS evidence_items (
  id text PRIMARY KEY NOT NULL,
  scan_id text NOT NULL,
  evidence_code text NOT NULL,
  platform text NOT NULL,
  evidence_class text NOT NULL,
  theme_slug text,
  source_url text NOT NULL,
  domain_host text NOT NULL,
  published_date text,
  native_excerpt text NOT NULL,
  english_translation text,
  has_hard_forcing_event integer DEFAULT false NOT NULL
);
CREATE TABLE IF NOT EXISTS query_execution_logs (
  id text PRIMARY KEY NOT NULL,
  scan_id text NOT NULL,
  platform text NOT NULL,
  evidence_class text NOT NULL,
  query_or_endpoint text NOT NULL,
  target_domain text,
  results_count integer DEFAULT 0 NOT NULL,
  executed_at text DEFAULT (CURRENT_TIMESTAMP) NOT NULL
);
CREATE TABLE IF NOT EXISTS top5_candidates (
  id text PRIMARY KEY NOT NULL,
  scan_id text NOT NULL,
  rank integer NOT NULL,
  theme_slug text NOT NULL,
  problem_title text NOT NULL,
  platforms_json text NOT NULL,
  persona text NOT NULL,
  problem_scenario text NOT NULL,
  current_alternatives text NOT NULL,
  value_proposition text NOT NULL,
  pain_score integer NOT NULL,
  wtp_score integer NOT NULL,
  frequency_score integer NOT NULL,
  whitespace_score integer NOT NULL,
  organic_score integer NOT NULL,
  urgency_score integer NOT NULL,
  final_score integer NOT NULL,
  verdict text NOT NULL,
  kill_switches_json text NOT NULL,
  why_choose_json text NOT NULL,
  cited_urls_json text NOT NULL
);
CREATE TABLE IF NOT EXISTS competitor_audits (
  id text PRIMARY KEY NOT NULL,
  candidate_id text NOT NULL,
  incumbent_name text NOT NULL,
  platform text NOT NULL,
  pricing_model text NOT NULL,
  verified_weakness text NOT NULL,
  competitor_url text NOT NULL,
  review_source_url text NOT NULL
);
CREATE TABLE IF NOT EXISTS validation_pages (
  id text PRIMARY KEY NOT NULL,
  candidate_id text NOT NULL,
  slug text NOT NULL UNIQUE,
  locale text DEFAULT 'en' NOT NULL,
  outreach_dm text NOT NULL,
  interview_script_json text NOT NULL,
  landing_copy_json text NOT NULL,
  calculator_questions_json text NOT NULL,
  deposit_cents integer DEFAULT 1500 NOT NULL,
  visitors_count integer DEFAULT 0 NOT NULL,
  signups_count integer DEFAULT 0 NOT NULL,
  deposits_count integer DEFAULT 0 NOT NULL,
  interviews_total integer DEFAULT 0 NOT NULL,
  interviews_confirmed integer DEFAULT 0 NOT NULL
);
CREATE TABLE IF NOT EXISTS validation_leads (
  id text PRIMARY KEY NOT NULL,
  validation_page_id text NOT NULL,
  slug text NOT NULL,
  email text NOT NULL,
  exposure_score integer DEFAULT 0 NOT NULL,
  deposit_cents integer DEFAULT 0 NOT NULL,
  stripe_session_id text,
  payment_status text DEFAULT 'waitlist' NOT NULL,
  created_at text DEFAULT (CURRENT_TIMESTAMP) NOT NULL
);
CREATE TABLE IF NOT EXISTS analytics_events (
  id text PRIMARY KEY NOT NULL,
  session_id text NOT NULL,
  route text NOT NULL,
  section text DEFAULT 'overview' NOT NULL,
  event_type text NOT NULL,
  event_count integer DEFAULT 1 NOT NULL,
  duration_seconds integer DEFAULT 0 NOT NULL,
  country_code text DEFAULT 'UNKNOWN' NOT NULL,
  device_type text DEFAULT 'Desktop' NOT NULL,
  ui_lang text DEFAULT 'en' NOT NULL,
  utm_source text DEFAULT 'direct' NOT NULL,
  utm_medium text DEFAULT 'organic' NOT NULL,
  utm_campaign text DEFAULT 'none' NOT NULL,
  utm_content text,
  referrer text,
  created_at text DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
  updated_at text DEFAULT (CURRENT_TIMESTAMP) NOT NULL
);
CREATE TABLE IF NOT EXISTS execution_trackers (
  id text PRIMARY KEY NOT NULL,
  scan_id text NOT NULL,
  candidate_id text NOT NULL UNIQUE,
  infra_cost_cents integer DEFAULT 0 NOT NULL,
  ad_spend_cents integer DEFAULT 0 NOT NULL,
  ad_clicks integer DEFAULT 0 NOT NULL,
  usability_users_tested integer DEFAULT 0 NOT NULL,
  usability_users_passed integer DEFAULT 0 NOT NULL,
  scope_locked integer DEFAULT 0 NOT NULL,
  eu_gdpr_hosted integer DEFAULT 0 NOT NULL,
  privacy_tos_published integer DEFAULT 0 NOT NULL,
  data_deletion_tested integer DEFAULT 0 NOT NULL,
  non_advisory_disclaimer integer DEFAULT 1 NOT NULL,
  telemetry_instrumented integer DEFAULT 0 NOT NULL,
  day7_activation_pct integer DEFAULT 0 NOT NULL,
  median_ttfv_hours integer DEFAULT 0 NOT NULL,
  day30_retention_pct integer DEFAULT 0 NOT NULL,
  deposit_to_paid_pct integer DEFAULT 0 NOT NULL,
  active_partners_count integer DEFAULT 0 NOT NULL,
  aso_page_cvr_pct integer DEFAULT 0 NOT NULL,
  aso_trial_to_paid_pct integer DEFAULT 0 NOT NULL,
  updated_at text DEFAULT (CURRENT_TIMESTAMP) NOT NULL
);
CREATE TABLE IF NOT EXISTS scan_jobs (
  id text PRIMARY KEY NOT NULL,
  workspace_id text DEFAULT 'ws_default' NOT NULL,
  user_id text DEFAULT 'workspace-owner' NOT NULL,
  idempotency_key text,
  status text DEFAULT 'queued' NOT NULL,
  country_codes_json text NOT NULL,
  platforms_json text NOT NULL,
  custom_topic text,
  target_customer text,
  objective text,
  total_countries integer DEFAULT 1 NOT NULL,
  completed_countries integer DEFAULT 0 NOT NULL,
  failed_countries integer DEFAULT 0 NOT NULL,
  error_summary text,
  created_at text DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
  updated_at text DEFAULT (CURRENT_TIMESTAMP) NOT NULL
);
CREATE TABLE IF NOT EXISTS scan_job_items (
  id text PRIMARY KEY NOT NULL,
  job_id text NOT NULL,
  country_code text NOT NULL,
  country_name text NOT NULL,
  status text DEFAULT 'queued' NOT NULL,
  scan_id text,
  attempt_count integer DEFAULT 0 NOT NULL,
  total_collected integer DEFAULT 0 NOT NULL,
  provider_summary_json text,
  error_message text,
  started_at text,
  completed_at text,
  updated_at text DEFAULT (CURRENT_TIMESTAMP) NOT NULL
);
CREATE TABLE IF NOT EXISTS workspace_shares (
  id text PRIMARY KEY NOT NULL,
  token_hash text NOT NULL UNIQUE,
  scan_id text NOT NULL,
  workspace_id text DEFAULT 'ws_default' NOT NULL,
  role text DEFAULT 'read_only_client' NOT NULL,
  label text,
  expires_at text NOT NULL,
  revoked_at text,
  created_at text DEFAULT (CURRENT_TIMESTAMP) NOT NULL
);
CREATE TABLE IF NOT EXISTS security_audit_events (
  id text PRIMARY KEY NOT NULL,
  workspace_id text NOT NULL,
  actor_role text NOT NULL,
  action text NOT NULL,
  target_id text,
  metadata_json text,
  created_at text DEFAULT (CURRENT_TIMESTAMP) NOT NULL
);
CREATE TABLE IF NOT EXISTS rate_limit_buckets (
  key text PRIMARY KEY NOT NULL,
  window_start_ms integer NOT NULL,
  count integer DEFAULT 1 NOT NULL
);
CREATE TABLE IF NOT EXISTS feasibility_gates (
  id text PRIMARY KEY NOT NULL,
  candidate_id text NOT NULL UNIQUE REFERENCES top5_candidates(id) ON DELETE CASCADE,
  scan_id text NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
  workspace_id text DEFAULT 'ws_default' NOT NULL,
  platform text NOT NULL,
  target_keyword text,
  auto_signals_json text,
  manual_inputs_json text DEFAULT '{}' NOT NULL,
  gate_result_json text,
  gate_version text DEFAULT '1.0.0' NOT NULL,
  auto_refreshed_at text,
  updated_at text NOT NULL,
  created_at text DEFAULT (CURRENT_TIMESTAMP) NOT NULL
);
CREATE INDEX IF NOT EXISTS feasibility_gates_scan_idx ON feasibility_gates (scan_id);
`;

function createLocalNodeSqliteD1Adapter(customDbPath?: string): D1Database {
  // Dynamically load built-in node:sqlite & node:fs via process.getBuiltinModule in local Node 22+ so Workers esbuild skips bundling node:sqlite
  const loadBuiltin = (id: string): unknown => {
    const proc = process as unknown as { getBuiltinModule?: (modId: string) => unknown };
    if (typeof proc.getBuiltinModule === "function") {
      return proc.getBuiltinModule(id);
    }
    throw new Error(`Node builtin module loader unavailable for ${id}`);
  };
  const fs = loadBuiltin("node:fs") as typeof import("node:fs");
  const path = loadBuiltin("node:path") as typeof import("node:path");
  const { DatabaseSync } = loadBuiltin("node:sqlite") as {
    DatabaseSync: new (p: string) => {
      exec(sql: string): void;
      prepare(sql: string): {
        all(...params: unknown[]): Record<string, unknown>[];
        run(...params: unknown[]): { changes: number; lastInsertRowid: number };
        columns?: () => Array<{ name: string }>;
      };
    };
  };

  let dbPath = customDbPath;
  if (!dbPath) {
    const dir = path.join(process.cwd(), ".wrangler", "state", "v3", "d1");
    fs.mkdirSync(dir, { recursive: true });
    dbPath = path.join(dir, "gtm-engine-db.sqlite");
  }
  const sqlite = new DatabaseSync(dbPath);
  sqlite.exec("PRAGMA foreign_keys = ON;");
  sqlite.exec(INITIAL_MIGRATION_SQL);

  const ensureColumns = (tableName: string, alters: Array<[string, string, string?]>) => {
    const cols = new Set(
      sqlite
        .prepare(`PRAGMA table_info(${tableName})`)
        .all()
        .map((c) => String(c.name ?? ""))
    );
    for (const [colName, ddl, postSql] of alters) {
      if (!cols.has(colName)) {
        sqlite.exec(ddl);
        if (postSql) sqlite.exec(postSql);
      }
    }
  };

  ensureColumns("analytics_events", [
    ["event_count", "ALTER TABLE analytics_events ADD COLUMN event_count integer DEFAULT 1 NOT NULL"],
    ["country_code", "ALTER TABLE analytics_events ADD COLUMN country_code text DEFAULT 'UNKNOWN' NOT NULL"],
    ["device_type", "ALTER TABLE analytics_events ADD COLUMN device_type text DEFAULT 'Desktop' NOT NULL"],
    ["ui_lang", "ALTER TABLE analytics_events ADD COLUMN ui_lang text DEFAULT 'en' NOT NULL"],
    [
      "updated_at",
      "ALTER TABLE analytics_events ADD COLUMN updated_at text DEFAULT '' NOT NULL",
      "UPDATE analytics_events SET updated_at = created_at WHERE updated_at = ''",
    ],
  ]);

  ensureColumns("scans", [
    ["workspace_id", "ALTER TABLE scans ADD COLUMN workspace_id text DEFAULT 'ws_default' NOT NULL"],
    ["custom_topic", "ALTER TABLE scans ADD COLUMN custom_topic text"],
    ["target_customer", "ALTER TABLE scans ADD COLUMN target_customer text"],
    ["objective", "ALTER TABLE scans ADD COLUMN objective text"],
    ["idempotency_key", "ALTER TABLE scans ADD COLUMN idempotency_key text"],
    ["job_id", "ALTER TABLE scans ADD COLUMN job_id text"],
    ["error_message", "ALTER TABLE scans ADD COLUMN error_message text"],
    ["scoring_version", "ALTER TABLE scans ADD COLUMN scoring_version text DEFAULT '1.0.0' NOT NULL"],
    ["updated_at", "ALTER TABLE scans ADD COLUMN updated_at text"],
  ]);

  ensureColumns("evidence_items", [
    ["source_title", "ALTER TABLE evidence_items ADD COLUMN source_title text"],
    ["retrieved_at", "ALTER TABLE evidence_items ADD COLUMN retrieved_at text"],
    ["source_type", "ALTER TABLE evidence_items ADD COLUMN source_type text DEFAULT 'observed_market_data' NOT NULL"],
    ["verification_status", "ALTER TABLE evidence_items ADD COLUMN verification_status text DEFAULT 'public_url_verified' NOT NULL"],
  ]);

  sqlite.exec(`
    CREATE INDEX IF NOT EXISTS analytics_events_country_idx ON analytics_events (country_code);
    CREATE INDEX IF NOT EXISTS analytics_events_updated_at_idx ON analytics_events (updated_at);
    CREATE INDEX IF NOT EXISTS scans_workspace_id_idx ON scans (workspace_id);
    CREATE INDEX IF NOT EXISTS scans_idempotency_key_idx ON scans (idempotency_key);
    CREATE INDEX IF NOT EXISTS scan_jobs_workspace_idx ON scan_jobs (workspace_id);
    CREATE INDEX IF NOT EXISTS scan_jobs_idempotency_idx ON scan_jobs (idempotency_key);
    CREATE INDEX IF NOT EXISTS scan_job_items_job_idx ON scan_job_items (job_id);
    CREATE INDEX IF NOT EXISTS workspace_shares_scan_idx ON workspace_shares (scan_id);
  `);

  const makeStmt = (query: string, boundValues: unknown[] = []): D1PreparedStatement => {
    const normalizeParams = (vals: unknown[]) =>
      vals.map((v) => (typeof v === "boolean" ? (v ? 1 : 0) : v === undefined ? null : v));

    return {
      bind(...values: unknown[]) {
        return makeStmt(query, values);
      },
      async all<T = unknown>() {
        const stmt = sqlite.prepare(query);
        const isSelect = /^\s*(SELECT|PRAGMA|WITH)/i.test(query) || /\bRETURNING\b/i.test(query);
        const params = normalizeParams(boundValues);
        const rows = isSelect ? (stmt.all(...params) as T[]) : [];
        if (!isSelect) {
          stmt.run(...params);
        }
        return {
          results: rows,
          success: true,
          meta: {
            duration: 1,
            size_after: 0,
            rows_read: rows.length,
            rows_written: 0,
            last_row_id: 0,
            changed_db: false,
            changes: 0,
          },
        };
      },
      async run<T = unknown>() {
        const stmt = sqlite.prepare(query);
        const params = normalizeParams(boundValues);
        const info = stmt.run(...params);
        return {
          results: [] as T[],
          success: true,
          meta: {
            duration: 1,
            size_after: 0,
            rows_read: 0,
            rows_written: info.changes ?? 0,
            last_row_id: Number(info.lastInsertRowid ?? 0),
            changed_db: (info.changes ?? 0) > 0,
            changes: info.changes ?? 0,
          },
        };
      },
      async first<T = unknown>(colName?: string) {
        const stmt = sqlite.prepare(query);
        const params = normalizeParams(boundValues);
        const rows = stmt.all(...params);
        const firstRow = rows[0];
        if (!firstRow) return null;
        if (colName) return (firstRow[colName] as T) ?? null;
        return firstRow as unknown as T;
      },
      async raw<T = unknown[]>() {
        const stmt = sqlite.prepare(query);
        const isSelect = /^\s*(SELECT|PRAGMA|WITH)/i.test(query) || /\bRETURNING\b/i.test(query);
        const params = normalizeParams(boundValues);
        if (!isSelect) {
          stmt.run(...params);
          return [] as T[];
        }
        const rows = stmt.all(...params);
        return rows.map((r) => Object.values(r) as unknown as T);
      },
    } as unknown as D1PreparedStatement;
  };

  return {
    prepare(query: string) {
      return makeStmt(query);
    },
    async dump() {
      return new ArrayBuffer(0);
    },
    async batch<T = unknown>(statements: D1PreparedStatement[]) {
      const out: D1Result<T>[] = [];
      for (const s of statements) {
        out.push(await s.all<T>());
      }
      return out;
    },
    async exec(query: string) {
      sqlite.exec(query);
      return { count: 1, duration: 1 };
    },
  } as unknown as D1Database;
}

let testDbOverride: AppDb | null = null;

export function createInMemoryDb(): AppDb {
  const memD1 = createLocalNodeSqliteD1Adapter(":memory:");
  return drizzle(memD1, { schema });
}

export function setTestDbOverride(db: AppDb | null): void {
  testDbOverride = db;
}

/**
 * Request-scoped Cloudflare D1 Drizzle client using getCloudflareContext() from @opennextjs/cloudflare.
 * Falls back cleanly to a local D1-compatible SQLite database inside .wrangler/state/v3/d1 when running in local Node dev.
 */
export async function getDb(): Promise<AppDb> {
  if (testDbOverride) return testDbOverride;
  try {
    const ctx = await getCloudflareContext({ async: true });
    if (ctx?.env?.DB) {
      return drizzle(ctx.env.DB, { schema });
    }
  } catch {
    // Use local D1 SQLite adapter below
  }
  const localD1 = createLocalNodeSqliteD1Adapter();
  return drizzle(localD1, { schema });
}

/**
 * Helper to access Cloudflare Workers bindings (DB, EXPORTS_BUCKET, SCAN_QUEUE, secrets)
 * within the current request context.
 */
export async function getCloudflareEnv(): Promise<CloudflareEnv> {
  const { env } = await getCloudflareContext({ async: true });
  return env;
}

const seededDbInstances = new WeakSet<object>();

/**
 * Idempotently seeds the `country_packs` table from `COUNTRY_PACK_SEEDS`
 * without executing 50 sequential upserts on every request when already populated.
 */
export async function ensureCountryPacksSeeded(db: AppDb): Promise<void> {
  if (seededDbInstances.has(db)) return;

  const expectedCount = Object.keys(COUNTRY_PACK_SEEDS).length;
  try {
    const [countRow] = await db
      .select({ cnt: sql<number>`count(*)` })
      .from(schema.countryPacks);
    if (Number(countRow?.cnt ?? 0) >= expectedCount) {
      seededDbInstances.add(db);
      return;
    }
  } catch {
    // Proceed with upsert seeding below
  }

  const rows = Object.values(COUNTRY_PACK_SEEDS).map((pack) => ({
    code: pack.code,
    name: pack.name,
    language: pack.language,
    currency: pack.currency,
    gl: pack.gl,
    hl: pack.hl,
    appStoreCountryCode: pack.appStoreCountryCode,
    subredditsJson: JSON.stringify(pack.subreddits),
    complaintAndForumDomainsJson: JSON.stringify(pack.complaintAndForumDomains),
    regulatoryDomainsJson: JSON.stringify(pack.regulatoryDomains),
    macroStatsDomainsJson: JSON.stringify(pack.macroStatsDomains),
    competitorIntelligenceDomainsJson: JSON.stringify(pack.competitorIntelligenceDomains),
    nativePainQueriesJson: JSON.stringify(pack.nativePainQueries),
    topIosAppIdsJson: JSON.stringify(pack.topIosAppIds),
  }));

  const chunkSize = 6;
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    await db
      .insert(schema.countryPacks)
      .values(chunk)
      .onConflictDoNothing({ target: schema.countryPacks.code });
  }
  seededDbInstances.add(db);
}
