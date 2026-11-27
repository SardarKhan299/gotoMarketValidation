"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Check,
  Copy,
  FileSpreadsheet,
  FileText,
  Link2,
  Loader2,
  Trash2,
} from "lucide-react";
import type { ScanRow } from "@/db/schema";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateViews";

interface ShareItem {
  id: string;
  scanId: string;
  role: string;
  label: string | null;
  expiresAt: string;
  revokedAt: string | null;
  createdAt: string;
  shareUrl?: string;
}

interface AnalyticsSummaryData {
  summary: {
    totalUniqueUsers: number;
    activeUsersLast5Min: number;
    totalPageViews: number;
    avgSessionDurationSeconds: number;
    totalScansExecuted: number;
    totalValidationPages: number;
    totalWaitlistSignups: number;
    totalStripeDeposits: number;
  };
}

export function ReportsAndSharesView({
  scans,
  canAdmin,
  onGoNewResearch,
}: {
  scans: ScanRow[];
  canAdmin: boolean;
  onGoNewResearch: () => void;
}) {
  const completedScans = scans.filter(
    (s) => s.status === "completed" || s.status === "completed_with_errors"
  );

  const [selectedScanId, setSelectedScanId] = useState<string>(
    completedScans[0]?.id ?? ""
  );
  const [shares, setShares] = useState<ShareItem[]>([]);
  const [loadingShares, setLoadingShares] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);
  const [creatingShare, setCreatingShare] = useState(false);
  const [expiresDays, setExpiresDays] = useState<number>(14);
  const [shareLabel, setShareLabel] = useState<string>("Client review snapshot");
  const [latestCreatedUrl, setLatestCreatedUrl] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const [showTelemetry, setShowTelemetry] = useState(false);
  const [telemetry, setTelemetry] = useState<AnalyticsSummaryData | null>(null);
  const [loadingTelemetry, setLoadingTelemetry] = useState(false);
  const [telemetryError, setTelemetryError] = useState<string | null>(null);

  const loadShares = async (scanId: string) => {
    if (!scanId || !canAdmin) return;
    setLoadingShares(true);
    setShareError(null);
    try {
      const res = await fetch(`/api/scans/${scanId}/shares`);
      const json = (await res.json()) as { shares?: ShareItem[]; error?: string };
      if (!res.ok) throw new Error(json.error || "Failed to load share links");
      setShares(json.shares ?? []);
    } catch (err) {
      setShareError(err instanceof Error ? err.message : "Failed to load share links");
    } finally {
      setLoadingShares(false);
    }
  };

  const handleCreateShare = async () => {
    if (!selectedScanId) return;
    setCreatingShare(true);
    setShareError(null);
    setLatestCreatedUrl(null);
    try {
      const res = await fetch(`/api/scans/${selectedScanId}/shares`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: shareLabel.trim() || "Client review snapshot",
          expiresInDays: expiresDays,
          role: "read_only_client",
        }),
      });
      const json = (await res.json()) as {
        share?: ShareItem & { shareUrl: string };
        error?: string;
      };
      if (!res.ok || !json.share) {
        throw new Error(json.error || "Failed to create share link");
      }
      setLatestCreatedUrl(json.share.shareUrl);
      await loadShares(selectedScanId);
    } catch (err) {
      setShareError(err instanceof Error ? err.message : "Failed to create share link");
    } finally {
      setCreatingShare(false);
    }
  };

  const handleRevokeShare = async (shareId: string) => {
    if (!selectedScanId) return;
    try {
      const res = await fetch(`/api/scans/${selectedScanId}/shares`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shareId }),
      });
      if (!res.ok) {
        const j = (await res.json()) as { error?: string };
        throw new Error(j.error || "Failed to revoke share link");
      }
      await loadShares(selectedScanId);
    } catch (err) {
      setShareError(err instanceof Error ? err.message : "Failed to revoke share link");
    }
  };

  const loadTelemetry = async () => {
    setLoadingTelemetry(true);
    setTelemetryError(null);
    try {
      const res = await fetch("/api/analytics?range=30d");
      const json = (await res.json()) as AnalyticsSummaryData & { error?: string };
      if (!res.ok) throw new Error(json.error || "Failed to load telemetry");
      setTelemetry(json);
    } catch (err) {
      setTelemetryError(err instanceof Error ? err.message : "Failed to load telemetry");
    } finally {
      setLoadingTelemetry(false);
    }
  };

  if (completedScans.length === 0) {
    return (
      <EmptyState
        title="No completed research snapshots available for export"
        description="Run a market scan first to generate versioned Markdown executive reports, CSV evidence registers, print/PDF dossiers, and expiring client share links."
        actionLabel="Start new research"
        onAction={onGoNewResearch}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Persisted Research Snapshots & Exports */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Client-Ready Research Reports &amp; Exports
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Every exported report embeds Report v2.0.0 metadata, Scoring Rule v1.0.0, research date, benchmark provenance, assumptions, and non-advisory limitations.
          </p>
        </div>

        <div className="divide-y divide-slate-100">
          {completedScans.map((scan) => (
            <div
              key={scan.id}
              className="flex flex-col justify-between gap-3 px-6 py-4 text-xs sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                    {scan.countryCode}
                  </span>
                  <span className="font-semibold text-slate-900">
                    {scan.countryName}
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">
                    {scan.id}
                  </span>
                </div>
                <div className="mt-1 text-slate-600">
                  {scan.totalCollected} verified items · Research date:{" "}
                  {new Date(scan.createdAt).toLocaleDateString()} · Scoring v
                  {scan.scoringVersion || "1.0.0"}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={`/api/scans/${scan.id}?format=markdown`}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <FileText className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
                  <span>Markdown report</span>
                </a>
                <a
                  href={`/api/scans/${scan.id}?format=csv`}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                  <span>Evidence CSV</span>
                </a>
                <Link
                  href={`/results/${scan.id}`}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 font-semibold text-white hover:bg-slate-800"
                >
                  <span>Interactive / Print PDF</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Expiring & Revocable Read-Only Client Share Links */}
      {canAdmin && (
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Link2 className="h-4 w-4 text-blue-700" aria-hidden="true" />
                <span>Revocable Read-Only Client Share Links</span>
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Generate time-limited read-only links scoped to a single persisted scan without exposing your workspace session.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadShares(selectedScanId)}
              className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              Load existing links
            </button>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-12">
            <div className="sm:col-span-4">
              <label htmlFor="share-scan-select" className="block text-xs font-medium text-slate-700">
                Snapshot
              </label>
              <select
                id="share-scan-select"
                value={selectedScanId}
                onChange={(e) => {
                  setSelectedScanId(e.target.value);
                  void loadShares(e.target.value);
                }}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900"
              >
                {completedScans.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.countryName} ({s.countryCode}) — {s.id}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-4">
              <label htmlFor="share-label-input" className="block text-xs font-medium text-slate-700">
                Client label
              </label>
              <input
                id="share-label-input"
                type="text"
                maxLength={80}
                value={shareLabel}
                onChange={(e) => setShareLabel(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="share-expiry-select" className="block text-xs font-medium text-slate-700">
                Expires in
              </label>
              <select
                id="share-expiry-select"
                value={expiresDays}
                onChange={(e) => setExpiresDays(Number(e.target.value))}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900"
              >
                <option value={1}>1 day</option>
                <option value={7}>7 days</option>
                <option value={14}>14 days</option>
                <option value={30}>30 days</option>
              </select>
            </div>

            <div className="flex items-end sm:col-span-2">
              <button
                type="button"
                disabled={creatingShare || !selectedScanId}
                onClick={handleCreateShare}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-3 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
              >
                {creatingShare ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : null}
                <span>Create link</span>
              </button>
            </div>
          </div>

          {shareError && (
            <div className="mt-3">
              <ErrorState message={shareError} onRetry={() => void loadShares(selectedScanId)} />
            </div>
          )}

          {latestCreatedUrl && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950">
              <div className="truncate font-mono text-[11px]">{latestCreatedUrl}</div>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(latestCreatedUrl);
                  setCopiedUrl(true);
                  setTimeout(() => setCopiedUrl(false), 2000);
                }}
                className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-md border border-emerald-300 bg-white px-3 font-semibold text-emerald-900 hover:bg-emerald-100"
              >
                {copiedUrl ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedUrl ? "Copied" : "Copy share URL"}</span>
              </button>
            </div>
          )}

          {loadingShares ? (
            <div className="mt-4">
              <LoadingState label="Loading share links..." rows={2} />
            </div>
          ) : shares.length > 0 ? (
            <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100 pt-2 text-xs">
              {shares.map((s) => (
                <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <span className="font-semibold text-slate-900">{s.label || s.id}</span>{" "}
                    <span className="font-mono text-[11px] text-slate-500">({s.role})</span>
                    <div className="text-[11px] text-slate-600">
                      Expires {new Date(s.expiresAt).toLocaleDateString()}
                      {s.revokedAt ? ` · Revoked ${new Date(s.revokedAt).toLocaleDateString()}` : ""}
                    </div>
                  </div>
                  {!s.revokedAt && (
                    <button
                      type="button"
                      onClick={() => void handleRevokeShare(s.id)}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-md border border-rose-200 bg-white px-3 font-semibold text-rose-700 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Revoke</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : null}
        </section>
      )}

      {/* Progressive Disclosure: Workspace & Pilot Telemetry */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
            <Activity className="h-4 w-4 text-slate-600" aria-hidden="true" />
            <span>Workspace &amp; Gate 2 Validation Telemetry (30-Day Rollup)</span>
          </div>
          <button
            type="button"
            onClick={() => {
              const next = !showTelemetry;
              setShowTelemetry(next);
              if (next && !telemetry) void loadTelemetry();
            }}
            className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            {showTelemetry ? "Hide telemetry" : "View telemetry"}
          </button>
        </div>

        {showTelemetry && (
          <div className="mt-4">
            {loadingTelemetry ? (
              <LoadingState label="Loading 30-day workspace telemetry..." rows={2} />
            ) : telemetryError ? (
              <ErrorState message={telemetryError} onRetry={() => void loadTelemetry()} />
            ) : telemetry ? (
              <dl className="grid gap-3 sm:grid-cols-4">
                <div className="rounded-lg border border-slate-200 p-3 text-xs">
                  <dt className="text-slate-600">Unique Sessions</dt>
                  <dd className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {telemetry.summary.totalUniqueUsers}
                  </dd>
                </div>
                <div className="rounded-lg border border-slate-200 p-3 text-xs">
                  <dt className="text-slate-600">Avg Dwell Time</dt>
                  <dd className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {telemetry.summary.avgSessionDurationSeconds}s
                  </dd>
                </div>
                <div className="rounded-lg border border-slate-200 p-3 text-xs">
                  <dt className="text-slate-600">Validation Pages</dt>
                  <dd className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {telemetry.summary.totalValidationPages}
                  </dd>
                </div>
                <div className="rounded-lg border border-slate-200 p-3 text-xs">
                  <dt className="text-slate-600">Signups / Deposits</dt>
                  <dd className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {telemetry.summary.totalWaitlistSignups} / {telemetry.summary.totalStripeDeposits}
                  </dd>
                </div>
              </dl>
            ) : null}
          </div>
        )}
      </section>
    </div>
  );
}
