"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  Play,
  RefreshCw,
  Square,
  XCircle,
} from "lucide-react";
import type { ScanJobItemRow, ScanJobRow } from "@/db/schema";
import { MARKET_CAPABILITY_BY_CODE } from "@/lib/capabilities/markets";
import { flagEmoji } from "@/lib/utils";

const SOURCES = [
  "Reddit",
  "Hacker News",
  "Google News",
  "App Store reviews",
  "Google Play reviews",
  "GitHub issues",
  "StackExchange",
  "competitor sites",
];

function useRotatingSource(active: boolean) {
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setIdx((n) => (n + 1) % SOURCES.length), 1800);
    return () => clearInterval(t);
  }, [active]);
  return SOURCES[idx];
}

interface JobProgressCardProps {
  job: ScanJobRow;
  items: ScanJobItemRow[];
  isStepping: boolean;
  canWrite: boolean;
  onResumeJob: (jobId: string) => void;
  onCancelJob: (jobId: string) => void;
  onRetryFailed: (jobId: string) => void;
}

function StatusPill({ status }: { status: ScanJobRow["status"] }) {
  switch (status) {
    case "completed":
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-800">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          Completed
        </span>
      );
    case "completed_with_errors":
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-800">
          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
          Completed w/ errors
        </span>
      );
    case "running":
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-blue-800">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          Running
        </span>
      );
    case "queued":
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          Queued
        </span>
      );
    case "cancelled":
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
          Cancelled
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-rose-800">
          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
          Failed
        </span>
      );
  }
}

export function JobProgressCard({
  job,
  items,
  isStepping,
  canWrite,
  onResumeJob,
  onCancelJob,
  onRetryFailed,
}: JobProgressCardProps) {
  const hasQueued = items.some((i) => i.status === "queued");
  const hasRetryable = items.some(
    (i) => i.status === "failed" || i.status === "cancelled"
  );
  const canCancel = job.status === "queued" || job.status === "running";

  const isActive = canCancel;
  const done = job.completedCountries + job.failedCountries;
  const pct = job.totalCountries > 0 ? Math.round((done / job.totalCountries) * 100) : 0;
  const source = useRotatingSource(isActive);
  const runningId =
    items.find((i) => i.status === "running")?.id ??
    (isActive ? items.find((i) => i.status === "queued")?.id : undefined);
  const runningItem = items.find((i) => i.id === runningId);

  const title = isActive
    ? runningItem
      ? `Searching ${runningItem.countryName}…`
      : "Preparing search…"
    : job.status === "completed"
      ? "Research complete"
      : job.status === "completed_with_errors"
        ? "Finished with some errors"
        : job.status === "cancelled"
          ? "Research cancelled"
          : "Research failed";

  return (
    <section
      aria-label={`Research job ${job.id}`}
      aria-live="polite"
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center gap-5 p-6 sm:p-8">
        <div className="relative flex h-14 w-14 shrink-0 items-center justify-center">
          {isActive ? (
            <>
              <span className="absolute inset-0 animate-ping rounded-full bg-blue-400/30" />
              <span className="absolute inset-1.5 rounded-full bg-blue-100" />
              <Loader2 className="relative h-7 w-7 animate-spin text-blue-600" aria-hidden="true" />
            </>
          ) : job.status === "completed" ? (
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100">
              <CheckCircle2 className="h-7 w-7 text-emerald-600" aria-hidden="true" />
            </span>
          ) : (
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-amber-100">
              <AlertTriangle className="h-7 w-7 text-amber-600" aria-hidden="true" />
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold tracking-tight text-slate-900">{title}</h2>
            <StatusPill status={job.status} />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {isActive ? (
              <>
                Looking through{" "}
                <span key={source} className="inline-block animate-[fadeIn_0.4s_ease] font-semibold text-blue-700">
                  {source}
                </span>{" "}
                for real problems people talk about.
              </>
            ) : (
              <>
                {job.completedCountries} of {job.totalCountries}{" "}
                {job.totalCountries === 1 ? "market" : "markets"} done
                {job.failedCountries > 0 && <span className="text-rose-700"> · {job.failedCountries} failed</span>}
              </>
            )}
          </p>
        </div>

        {canWrite && (
          <div className="flex flex-wrap items-center gap-2">
            {hasQueued && !isStepping && job.status !== "cancelled" && (
              <button
                type="button"
                onClick={() => onResumeJob(job.id)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                <span>Continue</span>
              </button>
            )}
            {hasRetryable && !isStepping && (
              <button
                type="button"
                onClick={() => onRetryFailed(job.id)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry failed</span>
              </button>
            )}
            {canCancel && (
              <button
                type="button"
                onClick={() => onCancelJob(job.id)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-slate-500 hover:bg-rose-50 hover:text-rose-700"
              >
                <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                <span>Cancel</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Progress bar */}
      <div className="px-6 sm:px-8">
        <div className="flex items-center justify-between text-xs font-medium text-slate-500">
          <span>
            {done} / {job.totalCountries} {job.totalCountries === 1 ? "market" : "markets"}
          </span>
          <span className="font-mono">{pct}%</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <div
            className={`relative h-full rounded-full transition-all duration-700 ${
              isActive ? "bg-blue-600" : job.status === "completed" ? "bg-emerald-500" : "bg-amber-500"
            }`}
            style={{ width: `${Math.max(pct, isActive ? 4 : 0)}%` }}
          >
            {isActive && (
              <span className="absolute inset-0 animate-pulse bg-gradient-to-r from-transparent via-white/40 to-transparent" />
            )}
          </div>
        </div>
      </div>

      {/* Countries */}
      {items.length > 0 && (
        <ul className="mt-6 divide-y divide-slate-100 border-t border-slate-100">
          {items.map((item) => {
            const finished = item.status === "completed" || item.status === "completed_with_errors";
            const running = item.id === runningId;
            const meta = MARKET_CAPABILITY_BY_CODE[item.countryCode];
            return (
              <li
                key={item.id}
                className={`flex flex-wrap items-center gap-3 px-6 py-3.5 sm:px-8 ${running ? "bg-blue-50/60" : ""}`}
              >
                <span className="text-xl leading-none" aria-hidden="true">
                  {meta ? flagEmoji(meta.iso2) : "🌐"}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={`text-sm font-semibold ${item.status === "queued" && !running ? "text-slate-500" : "text-slate-900"}`}>
                    {item.countryName}
                  </p>
                  <p className="text-xs text-slate-500">
                    {running
                      ? `Scanning ${source}…`
                      : finished
                        ? `${item.totalCollected} signals found`
                        : item.status === "queued"
                          ? "Waiting in line"
                          : item.errorMessage || item.status}
                  </p>
                </div>

                {running ? (
                  <Loader2 className="h-5 w-5 animate-spin text-blue-600" aria-label="Searching" />
                ) : finished && item.scanId ? (
                  <Link
                    href={`/results/${item.scanId}`}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Open report
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                ) : item.status === "queued" ? (
                  <Clock className="h-4 w-4 text-slate-300" aria-label="Queued" />
                ) : item.status === "failed" ? (
                  <XCircle className="h-5 w-5 text-rose-500" aria-label="Failed" />
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
