#!/usr/bin/env node
/**
 * CLI Telemetry Scanner for GTM Validation Engine (Cloudflare D1 / Local SQLite).
 *
 * Reads `.wrangler/state/v3/d1/gtm-engine-db.sqlite` and outputs:
 *  1. Live & Total App Users / Sessions + Engagement & Rollup Efficiency KPIs
 *  2. Ad Campaign Performance (utm_source, utm_medium, utm_campaign, conv%, dwell)
 *  3. Users by Country (CF-IPCountry / Accept-Language) & Device (Desktop / Mobile / Tablet / Bot)
 *  4. Where Users Spend Time (route & section dwell breakdown)
 *  5. Existing Scans & Validation Pages Snapshot
 *
 * Usage:
 *   node --use-bundled-ca scripts/scan-analytics.mjs [--json] [--range=24h|7d|30d|all]
 */

import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const DB_PATH = path.resolve(
  process.cwd(),
  ".wrangler/state/v3/d1/gtm-engine-db.sqlite"
);

const ENSURE_ANALYTICS_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS analytics_events (
  id TEXT PRIMARY KEY NOT NULL,
  session_id TEXT NOT NULL,
  route TEXT NOT NULL,
  section TEXT DEFAULT 'overview' NOT NULL,
  event_type TEXT NOT NULL,
  event_count INTEGER DEFAULT 1 NOT NULL,
  duration_seconds INTEGER DEFAULT 0 NOT NULL,
  country_code TEXT DEFAULT 'UNKNOWN' NOT NULL,
  device_type TEXT DEFAULT 'Desktop' NOT NULL,
  ui_lang TEXT DEFAULT 'en' NOT NULL,
  utm_source TEXT DEFAULT 'direct' NOT NULL,
  utm_medium TEXT DEFAULT 'organic' NOT NULL,
  utm_campaign TEXT DEFAULT 'none' NOT NULL,
  utm_content TEXT,
  referrer TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE INDEX IF NOT EXISTS analytics_events_session_idx ON analytics_events (session_id);
CREATE INDEX IF NOT EXISTS analytics_events_route_idx ON analytics_events (route);
CREATE INDEX IF NOT EXISTS analytics_events_campaign_idx ON analytics_events (utm_campaign);
CREATE INDEX IF NOT EXISTS analytics_events_created_at_idx ON analytics_events (created_at);
`;

function ensureColumns(db) {
  const existingCols = new Set(
    db
      .prepare("PRAGMA table_info(analytics_events)")
      .all()
      .map((col) => String(col.name ?? ""))
  );
  const alters = [
    ["event_count", "ALTER TABLE analytics_events ADD COLUMN event_count INTEGER DEFAULT 1 NOT NULL"],
    ["country_code", "ALTER TABLE analytics_events ADD COLUMN country_code TEXT DEFAULT 'UNKNOWN' NOT NULL"],
    ["device_type", "ALTER TABLE analytics_events ADD COLUMN device_type TEXT DEFAULT 'Desktop' NOT NULL"],
    ["ui_lang", "ALTER TABLE analytics_events ADD COLUMN ui_lang TEXT DEFAULT 'en' NOT NULL"],
    ["updated_at", "ALTER TABLE analytics_events ADD COLUMN updated_at TEXT DEFAULT '' NOT NULL"],
  ];
  for (const [col, ddl] of alters) {
    if (!existingCols.has(col)) {
      db.exec(ddl);
      if (col === "updated_at") {
        db.exec("UPDATE analytics_events SET updated_at = created_at WHERE updated_at = ''");
      }
    }
  }
  db.exec(`
    CREATE INDEX IF NOT EXISTS analytics_events_country_idx ON analytics_events (country_code);
    CREATE INDEX IF NOT EXISTS analytics_events_updated_at_idx ON analytics_events (updated_at);
  `);
}

function parseTimestampMs(ts) {
  if (!ts) return NaN;
  const normalized =
    ts.includes("T") || ts.endsWith("Z")
      ? ts
      : `${ts.replace(" ", "T")}Z`;
  return Date.parse(normalized);
}

function parseRangeArg() {
  const arg = process.argv.find((a) => a.startsWith("--range="));
  const raw = arg ? arg.split("=")[1] : "all";
  return raw === "24h" || raw === "7d" || raw === "30d" ? raw : "all";
}

function main() {
  if (!fs.existsSync(DB_PATH)) {
    console.error(`D1 SQLite database not found at: ${DB_PATH}`);
    process.exit(1);
  }

  const range = parseRangeArg();
  const db = new DatabaseSync(DB_PATH);
  db.exec(ENSURE_ANALYTICS_TABLE_SQL);
  ensureColumns(db);

  const tables = db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
    )
    .all()
    .map((r) => r.name);

  const allRows = db
    .prepare(
      "SELECT id, session_id, route, section, event_type, event_count, duration_seconds, country_code, device_type, ui_lang, utm_source, utm_medium, utm_campaign, utm_content, referrer, created_at, updated_at FROM analytics_events ORDER BY updated_at DESC LIMIT 5000"
    )
    .all();

  const scans = tables.includes("scans")
    ? db
        .prepare(
          "SELECT id, country_code, country_name, status, total_collected, created_at FROM scans ORDER BY created_at DESC"
        )
        .all()
    : [];

  const validationPages = tables.includes("validation_pages")
    ? db
        .prepare(
          "SELECT slug, locale, visitors_count, signups_count, deposits_count, interviews_confirmed, interviews_total FROM validation_pages"
        )
        .all()
    : [];

  const nowMs = Date.now();
  const activeThresholdMs = 5 * 60 * 1000;
  const rangeWindowMs =
    range === "24h"
      ? 24 * 60 * 60 * 1000
      : range === "7d"
        ? 7 * 24 * 60 * 60 * 1000
        : range === "30d"
          ? 30 * 24 * 60 * 60 * 1000
          : null;

  const events = rangeWindowMs
    ? allRows.filter((ev) => {
        const tsMs = parseTimestampMs(ev.updated_at || ev.created_at);
        return !Number.isNaN(tsMs) && nowMs - tsMs <= rangeWindowMs;
      })
    : allRows;

  const uniqueSessions = new Set();
  const activeSessions = new Set();
  let totalRawEvents = 0;
  let totalPageViews = 0;
  let totalTimeSpentSeconds = 0;
  let totalWaitlistSignups = 0;
  let totalStripeDeposits = 0;

  const adMap = new Map();
  const timeMap = new Map();
  const countryMap = new Map();
  const deviceMap = new Map();
  const langMap = new Map();

  for (const ev of events) {
    const count = Math.max(1, Number(ev.event_count || 1));
    const secs = Math.max(0, Number(ev.duration_seconds || 0));
    const countryCode = ev.country_code || "UNKNOWN";
    const deviceType = ev.device_type || "Desktop";
    const uiLang = ev.ui_lang || "en";

    uniqueSessions.add(ev.session_id);
    const tsMs = parseTimestampMs(ev.updated_at || ev.created_at);
    if (!Number.isNaN(tsMs) && nowMs - tsMs <= activeThresholdMs) {
      activeSessions.add(ev.session_id);
    }

    totalRawEvents += count;
    if (ev.event_type === "page_view") totalPageViews += count;
    if (ev.event_type === "waitlist_signup") totalWaitlistSignups += count;
    if (ev.event_type === "stripe_deposit") totalStripeDeposits += count;
    totalTimeSpentSeconds += secs;

    const adKey = `${ev.utm_source}::${ev.utm_medium}::${ev.utm_campaign}`;
    const adEntry = adMap.get(adKey) ?? {
      utmSource: ev.utm_source,
      utmMedium: ev.utm_medium,
      utmCampaign: ev.utm_campaign,
      sessions: new Set(),
      pageViews: 0,
      scansRun: 0,
      signups: 0,
      deposits: 0,
      totalSeconds: 0,
    };
    adEntry.sessions.add(ev.session_id);
    if (ev.event_type === "page_view") adEntry.pageViews += count;
    if (ev.event_type === "scan_run") adEntry.scansRun += count;
    if (ev.event_type === "waitlist_signup") adEntry.signups += count;
    if (ev.event_type === "stripe_deposit") adEntry.deposits += count;
    adEntry.totalSeconds += secs;
    adMap.set(adKey, adEntry);

    const locKey = `${ev.route}::${ev.section}`;
    const locEntry = timeMap.get(locKey) ?? {
      route: ev.route,
      section: ev.section,
      sessions: new Set(),
      views: 0,
      totalSeconds: 0,
    };
    locEntry.sessions.add(ev.session_id);
    if (ev.event_type === "page_view" || ev.event_type === "tab_switch") {
      locEntry.views += count;
    }
    locEntry.totalSeconds += secs;
    timeMap.set(locKey, locEntry);

    const cEntry = countryMap.get(countryCode) ?? {
      countryCode,
      sessions: new Set(),
      views: 0,
      totalSeconds: 0,
      signups: 0,
      deposits: 0,
    };
    cEntry.sessions.add(ev.session_id);
    if (ev.event_type === "page_view") cEntry.views += count;
    if (ev.event_type === "waitlist_signup") cEntry.signups += count;
    if (ev.event_type === "stripe_deposit") cEntry.deposits += count;
    cEntry.totalSeconds += secs;
    countryMap.set(countryCode, cEntry);

    const dEntry = deviceMap.get(deviceType) ?? {
      deviceType,
      sessions: new Set(),
      views: 0,
      totalSeconds: 0,
    };
    dEntry.sessions.add(ev.session_id);
    if (ev.event_type === "page_view") dEntry.views += count;
    dEntry.totalSeconds += secs;
    deviceMap.set(deviceType, dEntry);

    const lEntry = langMap.get(uiLang) ?? {
      uiLang,
      sessions: new Set(),
      views: 0,
    };
    lEntry.sessions.add(ev.session_id);
    if (ev.event_type === "page_view") lEntry.views += count;
    langMap.set(uiLang, lEntry);
  }

  const totalUniqueUsers = uniqueSessions.size;
  const avgSessionDurationSeconds =
    totalUniqueUsers > 0
      ? Math.round(totalTimeSpentSeconds / totalUniqueUsers)
      : 0;

  const adPerformance = Array.from(adMap.values())
    .map((entry) => {
      const visitors = entry.sessions.size;
      const conversionRatePct =
        visitors > 0
          ? Number(
              (((entry.signups + entry.deposits) / visitors) * 100).toFixed(1)
            )
          : 0;
      const avgTimeSeconds =
        visitors > 0 ? Math.round(entry.totalSeconds / visitors) : 0;
      return {
        utmSource: entry.utmSource,
        utmMedium: entry.utmMedium,
        utmCampaign: entry.utmCampaign,
        visitors,
        pageViews: entry.pageViews,
        scansRun: entry.scansRun,
        signups: entry.signups,
        deposits: entry.deposits,
        conversionRatePct,
        avgTimeSeconds,
      };
    })
    .sort((a, b) => b.visitors - a.visitors || b.signups - a.signups);

  const timeBreakdown = Array.from(timeMap.values())
    .map((entry) => {
      const users = entry.sessions.size;
      return {
        route: entry.route,
        section: entry.section,
        users,
        views: entry.views,
        totalSeconds: entry.totalSeconds,
        avgSecondsPerUser:
          users > 0 ? Math.round(entry.totalSeconds / users) : 0,
      };
    })
    .sort((a, b) => b.totalSeconds - a.totalSeconds || b.views - a.views);

  const countryBreakdown = Array.from(countryMap.values())
    .map((entry) => {
      const users = entry.sessions.size;
      return {
        countryCode: entry.countryCode,
        users,
        views: entry.views,
        signups: entry.signups,
        deposits: entry.deposits,
        totalSeconds: entry.totalSeconds,
        avgSecondsPerUser:
          users > 0 ? Math.round(entry.totalSeconds / users) : 0,
      };
    })
    .sort((a, b) => b.users - a.users || b.totalSeconds - a.totalSeconds);

  const deviceBreakdown = Array.from(deviceMap.values())
    .map((entry) => {
      const users = entry.sessions.size;
      return {
        deviceType: entry.deviceType,
        users,
        views: entry.views,
        totalSeconds: entry.totalSeconds,
        avgSecondsPerUser:
          users > 0 ? Math.round(entry.totalSeconds / users) : 0,
      };
    })
    .sort((a, b) => b.users - a.users || b.totalSeconds - a.totalSeconds);

  const languageBreakdown = Array.from(langMap.values())
    .map((entry) => ({
      uiLang: entry.uiLang,
      users: entry.sessions.size,
      views: entry.views,
    }))
    .sort((a, b) => b.users - a.users || b.views - a.views);

  const report = {
    scannedAt: new Date().toISOString(),
    databasePath: DB_PATH,
    tables,
    summary: {
      range,
      storageRowsCount: events.length,
      totalRawEvents,
      totalUniqueUsers,
      activeUsersLast5Min: activeSessions.size,
      totalPageViews,
      totalTimeSpentSeconds,
      avgSessionDurationSeconds,
      totalScansExecuted: scans.length,
      totalValidationPages: validationPages.length,
      totalWaitlistSignups,
      totalStripeDeposits,
    },
    adPerformance,
    countryBreakdown,
    deviceBreakdown,
    languageBreakdown,
    timeBreakdown,
    scansSnapshot: scans,
    validationPagesSnapshot: validationPages,
  };

  if (process.argv.includes("--json")) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  console.log(`=== GTM Validation Engine - App & Ad Telemetry Scan (${range}) ===`);
  console.log(`Database : ${DB_PATH}`);
  console.log(`Scanned  : ${report.scannedAt}`);
  console.log("");
  console.log("1. USERS & SESSIONS");
  console.log(`   - Unique App Users         : ${report.summary.totalUniqueUsers}`);
  console.log(`   - Active Users (last 5m)   : ${report.summary.activeUsersLast5Min}`);
  console.log(
    `   - D1 Rollup Storage Rows   : ${report.summary.storageRowsCount} (from ${report.summary.totalRawEvents} raw events)`
  );
  console.log(`   - Total Page Views         : ${report.summary.totalPageViews}`);
  console.log(`   - Total Dwell Time         : ${report.summary.totalTimeSpentSeconds}s`);
  console.log(`   - Avg Session Duration     : ${report.summary.avgSessionDurationSeconds}s`);
  console.log(`   - Waitlist Signups (events): ${report.summary.totalWaitlistSignups}`);
  console.log(`   - Stripe Deposits (events) : ${report.summary.totalStripeDeposits}`);
  console.log("");
  console.log("2. AD CAMPAIGN PERFORMANCE (UTM ATTRIBUTION)");
  if (adPerformance.length === 0) {
    console.log("   (No user sessions or ad UTM events recorded in analytics_events yet)");
  } else {
    console.table(adPerformance);
  }
  console.log("3. USERS BY COUNTRY & DEVICE");
  if (countryBreakdown.length === 0) {
    console.log("   (No country/device telemetry recorded yet)");
  } else {
    console.table(countryBreakdown);
    console.table(deviceBreakdown);
    if (languageBreakdown.length > 0) {
      console.table(languageBreakdown);
    }
  }
  console.log("4. WHERE USERS SPEND TIME (ROUTE & SECTION DWELL)");
  if (timeBreakdown.length === 0) {
    console.log("   (No route/section dwell heartbeats recorded in analytics_events yet)");
  } else {
    console.table(timeBreakdown);
  }
  console.log(
    `5. EXISTING SCANS (${scans.length}) & VALIDATION PAGES (${validationPages.length})`
  );
  if (scans.length > 0) {
    console.table(scans);
  }
  if (validationPages.length > 0) {
    console.table(validationPages);
  } else {
    console.log("   - validation_pages rows: 0");
  }
}

main();
