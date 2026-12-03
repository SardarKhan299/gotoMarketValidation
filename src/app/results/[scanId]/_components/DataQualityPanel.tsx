"use client";

import { CheckCircle2, ShieldCheck, XCircle } from "lucide-react";
import type { TransparencyAuditReport } from "@/lib/engine/auditReportBuilder";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/** Six data-quality checks behind the report (shown in "How we checked"). */
export function DataQualityPanel({ gate }: { gate: NonNullable<TransparencyAuditReport["phase1ExitGate"]> }) {
  const checks = [
    { ok: gate.passedVolume, label: "Enough data collected", detail: `${gate.totalItems} items (need 50+)` },
    { ok: gate.passedClassAB, label: "Mostly first-hand sources", detail: `${gate.classABCombinedPct}% Class A+B (need >50%)` },
    { ok: gate.passedDomainCap, label: "Not dominated by one website", detail: `Top: ${gate.maxDomainHost} at ${gate.singleDomainMaxPct}% (max 35%)` },
    { ok: gate.passedDuplicateCap, label: "Few duplicates", detail: `${gate.duplicateRatePct}% duplicates (max 20%)` },
    { ok: gate.passedClassECap, label: "Little low-quality noise", detail: `${gate.classEPct}% Class E (max 10%)` },
    { ok: gate.passedThemeDiversity, label: "Several different problem themes", detail: `${gate.distinctThemesCount} themes (need 3+)` },
  ];
  const passed = checks.filter((c) => c.ok).length;

  return (
    <Card className="gap-4">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShieldCheck className={cn("size-5", gate.passedAllGates ? "text-emerald-600" : "text-amber-600")} aria-hidden="true" />
          {gate.passedAllGates ? "This data is reliable" : "Some data checks need review"}
        </CardTitle>
        <CardDescription>
          {passed} of {checks.length} quality checks passed
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {checks.map((c) => (
            <li key={c.label} className="flex items-start gap-2 text-xs">
              {c.ok ? (
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
              ) : (
                <XCircle className="mt-0.5 size-4 shrink-0 text-rose-600" aria-hidden="true" />
              )}
              <span>
                <span className="font-medium text-slate-800">{c.label}</span>
                <span className="block text-[11px] text-slate-500">{c.detail}</span>
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
