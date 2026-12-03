"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  BarChart3,
  Clock,
  Eye,
  Globe2,
  Laptop,
  Link2,
  RefreshCw,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";

type RangeOption = "24h" | "7d" | "30d" | "all";

interface AnalyticsResponse {
  summary: {
    range: RangeOption;
    storageRowsCount: number;
    totalRawEvents: number;
    totalUniqueUsers: number;
    activeUsersLast5Min: number;
    totalPageViews: number;
    totalTimeSpentSeconds: number;
    avgSessionDurationSeconds: number;
    totalScansExecuted: number;
    totalValidationPages: number;
    totalWaitlistSignups: number;
  };
  referrerBreakdown: Array<{
    source: string;
    users: number;
    views: number;
    scansRun: number;
    totalSeconds: number;
    avgSecondsPerUser: number;
  }>;
  adPerformance: Array<{
    utmSource: string;
    utmMedium: string;
    utmCampaign: string;
    visitors: number;
    pageViews: number;
    scansRun: number;
    signups: number;
    conversionRate: number;
    avgTimeSeconds: number;
  }>;
  timeBreakdown: Array<{
    route: string;
    section: string;
    users: number;
    views: number;
    totalSeconds: number;
    avgSecondsPerUser: number;
  }>;
  countryBreakdown: Array<{
    countryCode: string;
    users: number;
    views: number;
    totalSeconds: number;
    avgSecondsPerUser: number;
    signups: number;
  }>;
  deviceBreakdown: Array<{
    deviceType: string;
    users: number;
    views: number;
    totalSeconds: number;
    avgSecondsPerUser: number;
  }>;
  recentSessions: Array<{
    sessionTag: string;
    countryCode: string;
    deviceType: string;
    source: string;
    pagesVisited: number;
    pageViews: number;
    topSection: string;
    totalSeconds: number;
    lastSeenAt: string;
  }>;
}

function formatDuration(totalSec: number): string {
  if (!totalSec || totalSec <= 0) return "0s";
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

function formatSectionLabel(section: string): string {
  return section
    .replace(/^results_/, "Results · ")
    .replace(/^tab:/, "Tab · ")
    .replace(/_/g, " ");
}

export default function AnalyticsDashboardPage() {
  const [range, setRange] = useState<RangeOption>("7d");
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async (selectedRange: RangeOption) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/analytics?range=${selectedRange}`);
      const json = (await res.json()) as AnalyticsResponse & { error?: string };
      if (!res.ok) throw new Error(json.error || "Failed to load analytics");
      setData(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load visitor analytics");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAnalytics(range);
  }, [range, loadAnalytics]);

  const maxTimeSec = Math.max(1, ...(data?.timeBreakdown.map((t) => t.totalSeconds) ?? [1]));
  const maxRefUsers = Math.max(1, ...(data?.referrerBreakdown.map((r) => r.users) ?? [1]));
  const maxCountryUsers = Math.max(1, ...(data?.countryBreakdown.map((c) => c.users) ?? [1]));

  return (
    <div className="space-y-6">
      {/* Header & Range Controls */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="gap-1 font-mono text-[11px]">
              <Activity className="h-3 w-3 text-emerald-600" aria-hidden="true" />
              First-Party D1 Telemetry
            </Badge>
            <span className="text-xs text-slate-500">
              No third-party cookies · Blocked by 0 ad-blockers
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            Visitor &amp; Engagement Analytics
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            See how many visitors arrive, where they come from, their country &amp; device, and which pages/sections hold their attention.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            {(
              [
                { key: "24h", label: "24h" },
                { key: "7d", label: "7 Days" },
                { key: "30d", label: "30 Days" },
                { key: "all", label: "All Time" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                aria-pressed={range === opt.key}
                onClick={() => setRange(opt.key)}
                className={`min-h-[40px] rounded-md px-3 text-xs font-semibold transition ${
                  range === opt.key
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={() => void loadAnalytics(range)}
            disabled={loading}
            className="min-h-[44px] gap-1.5 text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            Refresh
          </Button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800"
        >
          {error}
        </div>
      )}

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard
          label="Unique Visitors"
          value={data ? String(data.summary.totalUniqueUsers) : "—"}
          icon={Users}
        />
        <StatCard
          label="Active Now (5m)"
          value={data ? String(data.summary.activeUsersLast5Min) : "—"}
          icon={Activity}
        />
        <StatCard
          label="Total Page Views"
          value={data ? String(data.summary.totalPageViews) : "—"}
          icon={Eye}
        />
        <StatCard
          label="Avg Time / Visitor"
          value={data ? formatDuration(data.summary.avgSessionDurationSeconds) : "—"}
          icon={Clock}
        />
        <StatCard
          label="Scans Executed"
          value={data ? String(data.summary.totalScansExecuted) : "—"}
          icon={BarChart3}
        />
      </div>

      {/* Main 2-Column Insights Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* 1. Where Visitors Spend the Most Time */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Clock className="h-4 w-4 text-blue-700" aria-hidden="true" />
              Where Visitors Spend Most Time (Pages &amp; Sections)
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!data || data.timeBreakdown.length === 0 ? (
              <p className="text-xs text-slate-500">
                No page dwell heartbeats recorded for this time window yet.
              </p>
            ) : (
              <div className="space-y-3">
                {data.timeBreakdown.slice(0, 10).map((row) => {
                  const pct = Math.max(4, Math.round((row.totalSeconds / maxTimeSec) * 100));
                  return (
                    <div key={`${row.route}::${row.section}`} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 truncate font-medium text-slate-900">
                          <span className="font-mono text-[11px] text-blue-700">{row.route}</span>{" "}
                          <span className="text-slate-500">· {formatSectionLabel(row.section)}</span>
                        </div>
                        <div className="shrink-0 font-mono text-[11px] font-semibold text-slate-800">
                          {formatDuration(row.totalSeconds)}
                          <span className="ml-1.5 font-normal text-slate-500">
                            ({row.users}u · avg {formatDuration(row.avgSecondsPerUser)})
                          </span>
                        </div>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-blue-600 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* 2. Where Visitors Come From (Referrers & UTM Sources) */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Link2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              Where Visitors Come From (Referrers &amp; Campaigns)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {!data || data.referrerBreakdown.length === 0 ? (
              <p className="text-xs text-slate-500">
                No visitor sources recorded for this window yet.
              </p>
            ) : (
              <div className="space-y-3">
                {data.referrerBreakdown.slice(0, 10).map((row) => {
                  const pct = Math.max(5, Math.round((row.users / maxRefUsers) * 100));
                  return (
                    <div key={row.source} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-semibold text-slate-900">{row.source}</span>
                        <span className="shrink-0 font-mono text-[11px] text-slate-700">
                          {row.users} visitor{row.users === 1 ? "" : "s"} · {row.views} views · avg{" "}
                          {formatDuration(row.avgSecondsPerUser)}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-emerald-600 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-600">
              <strong className="text-slate-800">Tip for LinkedIn / University posts:</strong> Append{" "}
              <code className="rounded bg-white px-1 py-0.5 font-mono text-slate-800">
                ?utm_source=linkedin&amp;utm_campaign=students
              </code>{" "}
              to your link to track exact campaign clicks and time spent here.
            </div>
          </CardContent>
        </Card>

        {/* 3. Visitor Countries (Cloudflare Edge Geo) */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Globe2 className="h-4 w-4 text-indigo-700" aria-hidden="true" />
              Visitor Countries (Cloudflare CF-IPCountry)
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!data || data.countryBreakdown.length === 0 ? (
              <p className="text-xs text-slate-500">No country telemetry recorded yet.</p>
            ) : (
              <div className="space-y-3">
                {data.countryBreakdown.slice(0, 10).map((c) => {
                  const pct = Math.max(5, Math.round((c.users / maxCountryUsers) * 100));
                  return (
                    <div key={c.countryCode} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-slate-900">{c.countryCode}</span>
                        <span className="font-mono text-[11px] text-slate-700">
                          {c.users} visitor{c.users === 1 ? "" : "s"} · {c.views} views · avg{" "}
                          {formatDuration(c.avgSecondsPerUser)}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-indigo-600 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* 4. Devices */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Laptop className="h-4 w-4 text-slate-700" aria-hidden="true" />
              Devices &amp; Screen Types
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!data || data.deviceBreakdown.length === 0 ? (
              <p className="text-xs text-slate-500">No device telemetry recorded yet.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {data.deviceBreakdown.map((d) => (
                  <div
                    key={d.deviceType}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs"
                  >
                    <div className="font-semibold text-slate-900">{d.deviceType}</div>
                    <div className="mt-1 font-mono text-lg font-bold text-slate-900">
                      {d.users}
                      <span className="ml-1 text-xs font-normal text-slate-500">visitors</span>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-600">
                      {d.views} views · avg {formatDuration(d.avgSecondsPerUser)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Anonymized Visitor Sessions */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Recent Visitor Sessions (Anonymized)</CardTitle>
        </CardHeader>
        <CardContent>
          {!data || data.recentSessions.length === 0 ? (
            <p className="text-xs text-slate-500">No recent visitor sessions recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">Country</th>
                    <th className="px-3 py-2.5">Device</th>
                    <th className="px-3 py-2.5">Came From</th>
                    <th className="px-3 py-2.5">Most Time Spent On</th>
                    <th className="px-3 py-2.5">Views</th>
                    <th className="px-3 py-2.5">Dwell Time</th>
                    <th className="px-3 py-2.5">Last Active (UTC)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recentSessions.map((s) => (
                    <tr key={s.sessionTag} className="hover:bg-slate-50">
                      <td className="px-3 py-2.5 font-mono font-semibold text-slate-900">
                        {s.countryCode}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">{s.deviceType}</td>
                      <td className="px-3 py-2.5 font-medium text-slate-800">{s.source}</td>
                      <td className="max-w-[260px] truncate px-3 py-2.5 font-mono text-[11px] text-blue-700">
                        {formatSectionLabel(s.topSection)}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-slate-700">{s.pageViews}</td>
                      <td className="px-3 py-2.5 font-mono font-semibold text-slate-900">
                        {formatDuration(s.totalSeconds)}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-slate-500">
                        {s.lastSeenAt.slice(0, 16).replace("T", " ")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
