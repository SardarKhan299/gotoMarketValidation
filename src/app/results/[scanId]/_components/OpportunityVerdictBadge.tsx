"use client";

import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";

export function OpportunityVerdictBadge({ verdict, score }: { verdict: string; score: number }) {
  if (verdict === "Tier 1 Go") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-800">
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
        <span>{score}/100 · {verdict}</span>
      </span>
    );
  }
  if (verdict === "Tier 2 Hold") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-800">
        <AlertTriangle className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
        <span>{score}/100 · {verdict}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-rose-800">
      <XCircle className="h-3.5 w-3.5 text-rose-700" aria-hidden="true" />
      <span>{score}/100 · {verdict}</span>
    </span>
  );
}
