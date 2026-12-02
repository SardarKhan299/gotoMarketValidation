"use client";

import Link from "next/link";
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  Globe,
  ShieldCheck,
  Target,
} from "lucide-react";
import { PartialDataBanner } from "@/components/ui/StateViews";
import type { ScanRow, Top5CandidateRow } from "@/db/schema";
import type { TransparencyAuditReport } from "@/lib/engine/auditReportBuilder";
import type { PrimaryReportTab } from "./types";

export function ReportOverview({
  scan,
  top5Candidates,
  transparencyReport,
  primaryTab,
  exportShareParam,
  onPrimaryTabChange,
}: {
  scan: ScanRow;
  top5Candidates: Top5CandidateRow[];
  transparencyReport: TransparencyAuditReport;
  primaryTab: PrimaryReportTab;
  exportShareParam: string;
  onPrimaryTabChange: (tab: PrimaryReportTab) => void;
}) {
  const mkt = transparencyReport.marketCostBenchmark;

  return (
    <>
      {/* Header & Exports */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end">
        <div>
          <Link
            href="/scans"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/40"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to scans
          </Link>
          <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              {scan.countryName} ({scan.countryCode}) Market Report
            </h1>
            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
              {transparencyReport.part1Breakdown.totalItems} URLs
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={`/api/scans/${scan.id}?format=csv${exportShareParam}`}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white transition hover:bg-slate-800"
          >
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            <span>CSV ({transparencyReport.part1Breakdown.totalItems})</span>
          </a>
        </div>
      </div>

      {scan.status === "completed_with_errors" && (
        <PartialDataBanner
          message={
            scan.errorMessage ||
            "This scan completed with partial upstream provider errors; all verified findings were preserved."
          }
        />
      )}

      {/* 4 Key KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-xs text-slate-600">Top Opportunity</div>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="font-mono text-xl font-bold text-slate-900 tabular-nums">
              {top5Candidates[0]?.finalScore ?? 0}/100
            </span>
            <span className="text-xs font-semibold text-emerald-700">
              {top5Candidates[0]?.verdict}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-xs text-slate-600">
            Search CPC ({mkt.countryCode})
          </div>
          <div className="mt-1.5 font-mono text-xl font-bold text-slate-900 tabular-nums">
            {mkt.avgSearchCpc}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-xs text-slate-600">Mobile CPI (iOS / Android)</div>
          <div className="mt-1.5 font-mono text-base font-bold text-slate-900 tabular-nums">
            {mkt.avgIosCpi.replace(" / install", "")} · {mkt.avgAndroidCpi}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-xs text-slate-600">Monthly Launch Budget</div>
          <div className="mt-1.5 font-mono text-xl font-bold text-slate-900 tabular-nums">
            {mkt.recommendedMonthlyLaunchBudget}
          </div>
        </div>
      </div>

      {/* PHASE 1 EXIT REVIEW GATE GUARDRAILS (Master Sequence §2) */}
      {transparencyReport.phase1ExitGate && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs shadow-2xs">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono text-[11px] font-semibold ${
                transparencyReport.phase1ExitGate.passedAllGates
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  : "bg-amber-50 text-amber-800 border border-amber-200"
              }`}
            >
              {transparencyReport.phase1ExitGate.passedAllGates ? "PHASE 1 GATE: PASS" : "PHASE 1 GATE: REVIEW"}
            </span>
            <span className="font-semibold text-slate-800">
              Evidence Integrity &amp; Triangulation Checks
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            <span className={`rounded border px-2 py-0.5 ${transparencyReport.phase1ExitGate.passedVolume ? "border-emerald-200 bg-emerald-50/70 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"}`}>
              Items: {transparencyReport.phase1ExitGate.totalItems} (&gt;=50)
            </span>
            <span className={`rounded border px-2 py-0.5 ${transparencyReport.phase1ExitGate.passedClassAB ? "border-emerald-200 bg-emerald-50/70 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"}`}>
              Class A+B: {transparencyReport.phase1ExitGate.classABCombinedPct}% (&gt;50%)
            </span>
            <span className={`rounded border px-2 py-0.5 ${transparencyReport.phase1ExitGate.passedDomainCap ? "border-emerald-200 bg-emerald-50/70 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"}`}>
              Top Domain ({transparencyReport.phase1ExitGate.maxDomainHost}): {transparencyReport.phase1ExitGate.singleDomainMaxPct}% (&lt;35%)
            </span>
            <span className={`rounded border px-2 py-0.5 ${transparencyReport.phase1ExitGate.passedDuplicateCap ? "border-emerald-200 bg-emerald-50/70 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"}`}>
              Dupes: {transparencyReport.phase1ExitGate.duplicateRatePct}% (&lt;20%)
            </span>
            <span className={`rounded border px-2 py-0.5 ${transparencyReport.phase1ExitGate.passedClassECap ? "border-emerald-200 bg-emerald-50/70 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"}`}>
              Class E: {transparencyReport.phase1ExitGate.classEPct}% (&lt;=10%)
            </span>
            <span className={`rounded border px-2 py-0.5 ${transparencyReport.phase1ExitGate.passedThemeDiversity ? "border-emerald-200 bg-emerald-50/70 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"}`}>
              Themes: {transparencyReport.phase1ExitGate.distinctThemesCount} (&gt;=3)
            </span>
          </div>
        </div>
      )}

      {/* PRIMARY REPORT TABS (44px Touch Targets + ARIA) */}
      <div
        role="tablist"
        aria-label="Report sections"
        className="flex flex-wrap items-center gap-1 border-b border-slate-200"
      >
        <button
          type="button"
          role="tab"
          aria-selected={primaryTab === "opportunities"}
          onClick={() => onPrimaryTabChange("opportunities")}
          className={`inline-flex min-h-[44px] items-center gap-2 border-b-2 px-4 text-xs font-semibold transition ${
            primaryTab === "opportunities"
              ? "border-blue-700 text-blue-700"
              : "border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900"
          }`}
        >
          <Target className="h-4 w-4" aria-hidden="true" />
          <span>Top 5 Opportunities</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={primaryTab === "step1_foundation"}
          onClick={() => onPrimaryTabChange("step1_foundation")}
          className={`inline-flex min-h-[44px] items-center gap-2 border-b-2 px-4 text-xs font-semibold transition ${
            primaryTab === "step1_foundation"
              ? "border-blue-700 text-blue-700"
              : "border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900"
          }`}
        >
          <Globe className="h-4 w-4" aria-hidden="true" />
          <span>Step 1: Portals &amp; Macro</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={primaryTab === "cost_matrix"}
          onClick={() => onPrimaryTabChange("cost_matrix")}
          className={`inline-flex min-h-[44px] items-center gap-2 border-b-2 px-4 text-xs font-semibold transition ${
            primaryTab === "cost_matrix"
              ? "border-blue-700 text-blue-700"
              : "border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900"
          }`}
        >
          <BarChart3 className="h-4 w-4" aria-hidden="true" />
          <span>Cost & CPI Matrix</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={primaryTab === "register"}
          onClick={() => onPrimaryTabChange("register")}
          className={`inline-flex min-h-[44px] items-center gap-2 border-b-2 px-4 text-xs font-semibold transition ${
            primaryTab === "register"
              ? "border-blue-700 text-blue-700"
              : "border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900"
          }`}
        >
          <Database className="h-4 w-4" aria-hidden="true" />
          <span>Problem Register</span>
          <span className="rounded-full bg-slate-200 px-2 py-0.5 font-mono text-[11px] text-slate-800">
            {transparencyReport.part2ProblemRegister.length}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={primaryTab === "audit_log"}
          onClick={() => onPrimaryTabChange("audit_log")}
          className={`inline-flex min-h-[44px] items-center gap-2 border-b-2 px-4 text-xs font-semibold transition ${
            primaryTab === "audit_log"
              ? "border-blue-700 text-blue-700"
              : "border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900"
          }`}
        >
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          <span>Transparency & Query Log</span>
        </button>
      </div>

    </>
  );
}
