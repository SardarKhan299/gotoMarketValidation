import { NextResponse } from "next/server";
import { count, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { analyticsEvents, scans, validationPages } from "@/db/schema";
import {
  resolveWorkspaceSession,
  sanitizePublicError,
} from "@/lib/security/session";

const TrackEventSchema = z.object({
  sessionId: z.string().min(1).max(120),
  route: z.string().min(1).max(300),
  section: z.string().min(1).max(120).default("overview"),
  eventType: z.enum([
    "page_view",
    "heartbeat",
    "tab_switch",
    "scan_run",
    "waitlist_signup",
  ]),
  durationSeconds: z.number().int().min(0).max(3600).default(0),
  countryCode: z.string().min(2).max(10).optional(),
  deviceHint: z.enum(["Mobile", "Tablet", "Desktop", "Bot"]).optional(),
  uiLang: z.string().min(2).max(16).default("en"),
  utmSource: z.string().max(120).default("direct"),
  utmMedium: z.string().max(120).default("organic"),
  utmCampaign: z.string().max(160).default("none"),
  utmContent: z.string().max(160).optional(),
  referrer: z.string().max(400).optional(),
});

async function buildRollupId(parts: string[]): Promise<string> {
  const bytes = new TextEncoder().encode(parts.join("|"));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const hex = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `evt_${hex.slice(0, 24)}`;
}

function normalizeIsoCountry(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const code = raw.trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(code) && code !== "XX" && code !== "T1") {
    return code;
  }
  return null;
}

function extractCountryCode(request: Request, fallbackCountry?: string): string {
  const headerCandidates = [
    request.headers.get("cf-ipcountry"),
    request.headers.get("x-vercel-ip-country"),
    request.headers.get("x-country-code"),
  ];
  for (const h of headerCandidates) {
    const valid = normalizeIsoCountry(h);
    if (valid) return valid;
  }

  // Fallback to explicit region subtag in Accept-Language (e.g. "nl-NL,nl;q=0.9,en-US;q=0.8")
  const acceptLang = request.headers.get("accept-language") || "";
  const regionMatch = acceptLang.match(/\b[a-z]{2,3}-([A-Za-z]{2})\b/);
  if (regionMatch?.[1]) {
    const valid = normalizeIsoCountry(regionMatch[1]);
    if (valid) return valid;
  }

  return normalizeIsoCountry(fallbackCountry) ?? "UNKNOWN";
}

function detectDeviceType(
  request: Request,
  clientHint?: "Mobile" | "Tablet" | "Desktop" | "Bot"
): "Mobile" | "Tablet" | "Desktop" | "Bot" {
  const ua = request.headers.get("user-agent") || "";
  if (/(bot|crawl|spider|slurp|bingpreview|headless|curl|wget)/i.test(ua)) {
    return "Bot";
  }
  if (/(ipad|tablet|playbook|silk)|(android(?!.*mobi))/i.test(ua)) {
    return "Tablet";
  }
  if (/(iphone|ipod|android.*mobile|blackberry|iemobile|opera mini|mobile)/i.test(ua)) {
    return "Mobile";
  }
  if (/(windows|macintosh|linux|x11|cros)/i.test(ua)) {
    return "Desktop";
  }
  return clientHint ?? "Desktop";
}

function parseTimestampMs(ts: string | null | undefined): number {
  if (!ts) return NaN;
  const normalized =
    ts.includes("T") || ts.endsWith("Z") ? ts : `${ts.replace(" ", "T")}Z`;
  return Date.parse(normalized);
}

function extractReferrerSource(rawReferrer: string | null | undefined): string {
  if (!rawReferrer) return "Direct / Bookmark";
  try {
    const host = new URL(rawReferrer).hostname.replace(/^www\./, "").toLowerCase();
    if (
      !host ||
      host === "localhost" ||
      host === "127.0.0.1" ||
      host.includes("gtm-validation-engine")
    ) {
      return "Direct / Bookmark";
    }
    if (host === "lnkd.in" || host.endsWith("linkedin.com")) return "linkedin.com";
    if (host === "t.co" || host === "x.com" || host.endsWith("twitter.com")) return "x.com / twitter";
    if (host.endsWith("google.com") || host.includes(".google.")) return "google.com";
    return host;
  } catch {
    return "Direct / Bookmark";
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = TrackEventSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid analytics event", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const db = await getDb();
    const ev = parsed.data;
    const utmSource = ev.utmSource || "direct";
    const utmMedium = ev.utmMedium || "organic";
    const utmCampaign = ev.utmCampaign || "none";
    const countryCode = extractCountryCode(request, ev.countryCode);
    const deviceType = detectDeviceType(request, ev.deviceHint);
    const uiLang = (ev.uiLang || "en").toLowerCase().slice(0, 16);
    const nowIso = new Date().toISOString();

    const rollupId = await buildRollupId([
      ev.sessionId,
      ev.route,
      ev.section,
      ev.eventType,
      utmSource,
      utmMedium,
      utmCampaign,
    ]);

    await db
      .insert(analyticsEvents)
      .values({
        id: rollupId,
        sessionId: ev.sessionId,
        route: ev.route,
        section: ev.section,
        eventType: ev.eventType,
        eventCount: 1,
        durationSeconds: ev.durationSeconds,
        countryCode,
        deviceType,
        uiLang,
        utmSource,
        utmMedium,
        utmCampaign,
        utmContent: ev.utmContent ?? null,
        referrer: ev.referrer ?? null,
        createdAt: nowIso,
        updatedAt: nowIso,
      })
      .onConflictDoUpdate({
        target: analyticsEvents.id,
        set: {
          eventCount: sql`${analyticsEvents.eventCount} + 1`,
          durationSeconds: sql`${analyticsEvents.durationSeconds} + ${ev.durationSeconds}`,
          ...(countryCode !== "UNKNOWN" ? { countryCode } : {}),
          deviceType,
          uiLang,
          updatedAt: nowIso,
        },
      });

    return NextResponse.json({
      ok: true,
      id: rollupId,
      upserted: true,
      countryCode,
      deviceType,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: sanitizePublicError(error, "Failed to record analytics event"),
      },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  try {
    const session = await resolveWorkspaceSession(request);
    const url = new URL(request.url);
    const rawRange = url.searchParams.get("range") || "all";
    const range: "24h" | "7d" | "30d" | "all" =
      rawRange === "24h" || rawRange === "7d" || rawRange === "30d" ? rawRange : "all";

    const db = await getDb();
    const [allRows, [scanCountRow], allValPages] = await Promise.all([
      db
        .select()
        .from(analyticsEvents)
        .orderBy(desc(analyticsEvents.updatedAt))
        .limit(2000),
      db
        .select({ cnt: count() })
        .from(scans)
        .where(eq(scans.workspaceId, session.workspaceId)),
      db
        .select({
          slug: validationPages.slug,
          visitorsCount: validationPages.visitorsCount,
          signupsCount: validationPages.signupsCount,
          depositsCount: validationPages.depositsCount,
          interviewsConfirmed: validationPages.interviewsConfirmed,
          interviewsTotal: validationPages.interviewsTotal,
        })
        .from(validationPages)
        .limit(100),
    ]);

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
          const tsMs = parseTimestampMs(ev.updatedAt || ev.createdAt);
          return !Number.isNaN(tsMs) && nowMs - tsMs <= rangeWindowMs;
        })
      : allRows;

    const uniqueSessions = new Set<string>();
    const activeSessions = new Set<string>();
    let totalRawEvents = 0;
    let totalPageViews = 0;
    let totalDurationSeconds = 0;
    let totalSignups = 0;

    const adMap = new Map<
      string,
      {
        utmSource: string;
        utmMedium: string;
        utmCampaign: string;
        sessions: Set<string>;
        pageViews: number;
        totalSeconds: number;
        signups: number;
        scansRun: number;
      }
    >();

    const timeMap = new Map<
      string,
      {
        route: string;
        section: string;
        sessions: Set<string>;
        views: number;
        totalSeconds: number;
      }
    >();

    const countryMap = new Map<
      string,
      {
        countryCode: string;
        sessions: Set<string>;
        views: number;
        totalSeconds: number;
        signups: number;
      }
    >();

    const deviceMap = new Map<
      string,
      {
        deviceType: string;
        sessions: Set<string>;
        views: number;
        totalSeconds: number;
      }
    >();

    const langMap = new Map<
      string,
      {
        uiLang: string;
        sessions: Set<string>;
        views: number;
      }
    >();

    const referrerMap = new Map<
      string,
      {
        source: string;
        sessions: Set<string>;
        views: number;
        totalSeconds: number;
        scansRun: number;
      }
    >();

    const sessionMap = new Map<
      string,
      {
        sessionId: string;
        countryCode: string;
        deviceType: string;
        sourceLabel: string;
        routes: Set<string>;
        sectionSeconds: Map<string, number>;
        totalSeconds: number;
        pageViews: number;
        lastSeenMs: number;
        lastSeenAt: string;
      }
    >();

    for (const ev of events) {
      const count = Math.max(1, Number(ev.eventCount ?? 1));
      const secs = Math.max(0, Number(ev.durationSeconds ?? 0));
      const countryCode = ev.countryCode || "UNKNOWN";
      const deviceType = ev.deviceType || "Desktop";
      const uiLang = ev.uiLang || "en";

      uniqueSessions.add(ev.sessionId);
      const lastMs = parseTimestampMs(ev.updatedAt || ev.createdAt);
      if (!Number.isNaN(lastMs) && nowMs - lastMs <= activeThresholdMs) {
        activeSessions.add(ev.sessionId);
      }

      totalRawEvents += count;
      if (ev.eventType === "page_view") totalPageViews += count;
      if (ev.eventType === "waitlist_signup") totalSignups += count;
      totalDurationSeconds += secs;

      // Ad attribution bucket
      const adKey = `${ev.utmSource}::${ev.utmMedium}::${ev.utmCampaign}`;
      const adEntry = adMap.get(adKey) ?? {
        utmSource: ev.utmSource,
        utmMedium: ev.utmMedium,
        utmCampaign: ev.utmCampaign,
        sessions: new Set<string>(),
        pageViews: 0,
        totalSeconds: 0,
        signups: 0,
        scansRun: 0,
      };
      adEntry.sessions.add(ev.sessionId);
      if (ev.eventType === "page_view") adEntry.pageViews += count;
      if (ev.eventType === "waitlist_signup") adEntry.signups += count;
      if (ev.eventType === "scan_run") adEntry.scansRun += count;
      adEntry.totalSeconds += secs;
      adMap.set(adKey, adEntry);

      // Route & section dwell-time bucket
      const locKey = `${ev.route}::${ev.section}`;
      const locEntry = timeMap.get(locKey) ?? {
        route: ev.route,
        section: ev.section,
        sessions: new Set<string>(),
        views: 0,
        totalSeconds: 0,
      };
      locEntry.sessions.add(ev.sessionId);
      if (ev.eventType === "page_view" || ev.eventType === "tab_switch") {
        locEntry.views += count;
      }
      locEntry.totalSeconds += secs;
      timeMap.set(locKey, locEntry);

      // Country bucket
      const countryEntry = countryMap.get(countryCode) ?? {
        countryCode,
        sessions: new Set<string>(),
        views: 0,
        totalSeconds: 0,
        signups: 0,
      };
      countryEntry.sessions.add(ev.sessionId);
      if (ev.eventType === "page_view") countryEntry.views += count;
      if (ev.eventType === "waitlist_signup") countryEntry.signups += count;
      countryEntry.totalSeconds += secs;
      countryMap.set(countryCode, countryEntry);

      // Device bucket
      const deviceEntry = deviceMap.get(deviceType) ?? {
        deviceType,
        sessions: new Set<string>(),
        views: 0,
        totalSeconds: 0,
      };
      deviceEntry.sessions.add(ev.sessionId);
      if (ev.eventType === "page_view") deviceEntry.views += count;
      deviceEntry.totalSeconds += secs;
      deviceMap.set(deviceType, deviceEntry);

      // UI language bucket
      const langEntry = langMap.get(uiLang) ?? {
        uiLang,
        sessions: new Set<string>(),
        views: 0,
      };
      langEntry.sessions.add(ev.sessionId);
      if (ev.eventType === "page_view") langEntry.views += count;
      langMap.set(uiLang, langEntry);

      // Referrer / Traffic source bucket (combines UTM source if explicitly set, else clean referrer host)
      const refSource =
        ev.utmSource && ev.utmSource !== "direct"
          ? `${ev.utmSource} (${ev.utmMedium || "campaign"})`
          : extractReferrerSource(ev.referrer);
      const refEntry = referrerMap.get(refSource) ?? {
        source: refSource,
        sessions: new Set<string>(),
        views: 0,
        totalSeconds: 0,
        scansRun: 0,
      };
      refEntry.sessions.add(ev.sessionId);
      if (ev.eventType === "page_view") refEntry.views += count;
      if (ev.eventType === "scan_run") refEntry.scansRun += count;
      refEntry.totalSeconds += secs;
      referrerMap.set(refSource, refEntry);

      // Anonymized recent session summary
      const seenIso = ev.updatedAt || ev.createdAt;
      const seenMs = Number.isNaN(lastMs) ? 0 : lastMs;
      const sessEntry = sessionMap.get(ev.sessionId) ?? {
        sessionId: ev.sessionId,
        countryCode,
        deviceType,
        sourceLabel: refSource,
        routes: new Set<string>(),
        sectionSeconds: new Map<string, number>(),
        totalSeconds: 0,
        pageViews: 0,
        lastSeenMs: seenMs,
        lastSeenAt: seenIso,
      };
      if (sessEntry.countryCode === "UNKNOWN" && countryCode !== "UNKNOWN") {
        sessEntry.countryCode = countryCode;
      }
      if (sessEntry.sourceLabel === "Direct / Bookmark" && refSource !== "Direct / Bookmark") {
        sessEntry.sourceLabel = refSource;
      }
      sessEntry.routes.add(ev.route);
      const locLabel = `${ev.route} · ${ev.section}`;
      sessEntry.sectionSeconds.set(locLabel, (sessEntry.sectionSeconds.get(locLabel) ?? 0) + secs);
      sessEntry.totalSeconds += secs;
      if (ev.eventType === "page_view") sessEntry.pageViews += count;
      if (seenMs > sessEntry.lastSeenMs) {
        sessEntry.lastSeenMs = seenMs;
        sessEntry.lastSeenAt = seenIso;
      }
      sessionMap.set(ev.sessionId, sessEntry);
    }

    const adPerformance = Array.from(adMap.values())
      .map((a) => {
        const visitors = a.sessions.size;
        const conversionRate =
          visitors > 0 ? Number(((a.signups / visitors) * 100).toFixed(1)) : 0;
        const avgTimeSeconds = visitors > 0 ? Math.round(a.totalSeconds / visitors) : 0;
        return {
          utmSource: a.utmSource,
          utmMedium: a.utmMedium,
          utmCampaign: a.utmCampaign,
          visitors,
          pageViews: a.pageViews,
          scansRun: a.scansRun,
          signups: a.signups,
          conversionRate,
          avgTimeSeconds,
        };
      })
      .sort((a, b) => b.signups - a.signups || b.visitors - a.visitors);

    const timeBreakdown = Array.from(timeMap.values())
      .map((loc) => {
        const users = loc.sessions.size;
        return {
          route: loc.route,
          section: loc.section,
          users,
          views: loc.views,
          totalSeconds: loc.totalSeconds,
          avgSecondsPerUser: users > 0 ? Math.round(loc.totalSeconds / users) : 0,
        };
      })
      .sort((a, b) => b.totalSeconds - a.totalSeconds || b.users - a.users);

    const countryBreakdown = Array.from(countryMap.values())
      .map((c) => {
        const users = c.sessions.size;
        return {
          countryCode: c.countryCode,
          users,
          views: c.views,
          totalSeconds: c.totalSeconds,
          avgSecondsPerUser: users > 0 ? Math.round(c.totalSeconds / users) : 0,
          signups: c.signups,
        };
      })
      .sort((a, b) => b.users - a.users || b.totalSeconds - a.totalSeconds);

    const deviceBreakdown = Array.from(deviceMap.values())
      .map((d) => {
        const users = d.sessions.size;
        return {
          deviceType: d.deviceType,
          users,
          views: d.views,
          totalSeconds: d.totalSeconds,
          avgSecondsPerUser: users > 0 ? Math.round(d.totalSeconds / users) : 0,
        };
      })
      .sort((a, b) => b.users - a.users || b.totalSeconds - a.totalSeconds);

    const languageBreakdown = Array.from(langMap.values())
      .map((l) => ({
        uiLang: l.uiLang,
        users: l.sessions.size,
        views: l.views,
      }))
      .sort((a, b) => b.users - a.users || b.views - a.views);

    const referrerBreakdown = Array.from(referrerMap.values())
      .map((r) => {
        const users = r.sessions.size;
        return {
          source: r.source,
          users,
          views: r.views,
          scansRun: r.scansRun,
          totalSeconds: r.totalSeconds,
          avgSecondsPerUser: users > 0 ? Math.round(r.totalSeconds / users) : 0,
        };
      })
      .sort((a, b) => b.users - a.users || b.totalSeconds - a.totalSeconds);

    const recentSessions = Array.from(sessionMap.values())
      .sort((a, b) => b.lastSeenMs - a.lastSeenMs)
      .slice(0, 20)
      .map((s) => {
        let topSection = Array.from(s.routes)[0] ?? "/";
        let topSecTime = -1;
        for (const [sec, t] of s.sectionSeconds.entries()) {
          if (t > topSecTime) {
            topSecTime = t;
            topSection = sec;
          }
        }
        return {
          sessionTag: s.sessionId.slice(0, 14),
          countryCode: s.countryCode,
          deviceType: s.deviceType,
          source: s.sourceLabel,
          pagesVisited: s.routes.size,
          pageViews: s.pageViews,
          topSection,
          totalSeconds: s.totalSeconds,
          lastSeenAt: s.lastSeenAt,
        };
      });

    return NextResponse.json({
      summary: {
        range,
        storageRowsCount: events.length,
        totalRawEvents,
        totalUniqueUsers: uniqueSessions.size,
        activeUsersLast5Min: activeSessions.size,
        totalPageViews,
        totalTimeSpentSeconds: totalDurationSeconds,
        avgSessionDurationSeconds:
          uniqueSessions.size > 0
            ? Math.round(totalDurationSeconds / uniqueSessions.size)
            : 0,
        totalScansExecuted: Number(scanCountRow?.cnt ?? 0),
        totalValidationPages: allValPages.length,
        totalWaitlistSignups: totalSignups,
      },
      referrerBreakdown,
      adPerformance,
      timeBreakdown,
      countryBreakdown,
      deviceBreakdown,
      languageBreakdown,
      recentSessions,
      validationPagesSnapshot: allValPages,
    }, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: sanitizePublicError(error, "Failed to aggregate app analytics"),
      },
      { status: 500 }
    );
  }
}
