"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  HelpCircle,
  Inbox,
  Loader2,
  Lock,
  RefreshCw,
  XCircle,
} from "lucide-react";

export function LoadingState({
  label = "Loading workspace data...",
  rows = 3,
}: {
  label?: string;
  rows?: number;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-xl border border-slate-200 bg-white p-6"
    >
      <div className="flex items-center gap-2.5 text-xs font-medium text-slate-700">
        <Loader2 className="h-4 w-4 animate-spin text-blue-700" aria-hidden="true" />
        <span>{label}</span>
      </div>
      <div className="mt-4 space-y-2.5" aria-hidden="true">
        {Array.from({ length: rows }).map((_, idx) => (
          <div
            key={idx}
            className="h-10 animate-pulse rounded-lg bg-slate-100"
          />
        ))}
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
        <Inbox className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-slate-900">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-600">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ErrorState({
  title = "Unable to load data",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-rose-200 bg-rose-50/80 p-5 text-xs text-rose-900"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
          <div>
            <h3 className="font-semibold text-rose-950">{title}</h3>
            <p className="mt-1 leading-relaxed text-rose-800">{message}</p>
          </div>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3.5 py-2 font-semibold text-rose-900 transition hover:bg-rose-100"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        )}
      </div>
    </div>
  );
}

export function PermissionDeniedState({
  title = "Access restricted",
  message,
  backHref = "/",
}: {
  title?: string;
  message: string;
  backHref?: string;
}) {
  return (
    <div
      role="alert"
      className="mx-auto max-w-lg rounded-xl border border-amber-200 bg-amber-50/80 p-6 text-xs text-amber-950"
    >
      <div className="flex items-start gap-3">
        <Lock className="mt-0.5 h-5 w-5 shrink-0 text-amber-800" aria-hidden="true" />
        <div>
          <h2 className="text-sm font-semibold text-amber-950">{title}</h2>
          <p className="mt-1 leading-relaxed text-amber-900">{message}</p>
          <a
            href={backHref}
            className="mt-4 inline-flex min-h-[44px] items-center rounded-lg border border-amber-300 bg-white px-4 py-2 font-semibold text-slate-900 transition hover:bg-amber-100"
          >
            Return to Workspace
          </a>
        </div>
      </div>
    </div>
  );
}

export function PartialDataBanner({
  message,
  onRetryFailed,
}: {
  message: string;
  onRetryFailed?: () => void;
}) {
  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950"
    >
      <div className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
        <span>{message}</span>
      </div>
      {onRetryFailed && (
        <button
          type="button"
          onClick={onRetryFailed}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-amber-300 bg-white px-3 font-semibold text-amber-950 hover:bg-amber-100"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Retry failed items</span>
        </button>
      )}
    </div>
  );
}

export function TermHelpPill({
  term,
  explanation,
}: {
  term: string;
  explanation: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        onBlur={() => setOpen(false)}
        title={explanation}
        className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] font-medium text-slate-700 transition hover:bg-slate-100"
      >
        <span>{term}</span>
        <HelpCircle className="h-3 w-3 text-slate-500" aria-hidden="true" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute right-0 top-full z-50 mt-1.5 w-64 rounded-lg border border-slate-200 bg-slate-900 p-2.5 font-sans text-[11px] leading-relaxed text-slate-100 shadow-lg"
        >
          {explanation}
        </span>
      )}
    </span>
  );
}
