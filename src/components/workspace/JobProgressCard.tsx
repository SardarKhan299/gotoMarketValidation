"use client";

import React from "react";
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

  return (
    <section
      aria-label={`Research job ${job.id}`}
      className="rounded-xl border border-slate-200 bg-white p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill status={job.status} />
            <span className="font-mono text-[11px] text-slate-600">{job.id}</span>
            {job.customTopic && (
              <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                Topic: {job.customTopic}
              </span>
            )}
          </div>
          <p className="mt-1.5 text-xs text-slate-700">
            Progress:{" "}
            <strong className="font-mono text-slate-900">
              {job.completedCountries} / {job.totalCountries}
            </strong>{" "}
            markets completed
            {job.failedCountries > 0 && (
              <span className="ml-2 text-rose-700">
                ({job.failedCountries} failed)
              </span>
            )}
            {" · "}
            <span className="text-slate-500">
              Updated {new Date(job.updatedAt).toLocaleTimeString()}
            </span>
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
                <span>Continue queued steps</span>
              </button>
            )}
            {hasRetryable && !isStepping && (
              <button
                type="button"
                onClick={() => onRetryFailed(job.id)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry failed only</span>
              </button>
            )}
            {canCancel && (
              <button
                type="button"
                onClick={() => onCancelJob(job.id)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3.5 text-xs font-semibold text-rose-800 hover:bg-rose-50"
              >
                <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                <span>Cancel job</span>
              </button>
            )}
          </div>
        )}
      </div>

      {items.length > 0 && (
        <div className="mt-3 divide-y divide-slate-100">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
            >
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex w-9 items-center justify-center rounded bg-slate-100 py-0.5 font-mono text-[11px] font-bold text-slate-900">
                  {item.countryCode}
                </span>
                <span className="font-semibold text-slate-900">
                  {item.countryName}
                </span>
                <span className="font-mono text-[11px] text-slate-600">
                  [{item.status}]
                </span>
                {(item.status === "completed" ||
                  item.status === "completed_with_errors") && (
                  <span className="font-mono text-[11px] text-emerald-700">
                    {item.totalCollected} verified items
                  </span>
                )}
                {item.errorMessage && (
                  <span className="text-[11px] text-rose-700">
                    {item.errorMessage}
                  </span>
                )}
              </div>

              {item.scanId &&
                (item.status === "completed" ||
                  item.status === "completed_with_errors") && (
                  <Link
                    href={`/results/${item.scanId}`}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <span>Open report</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
