"use client";

import Link from "next/link";
import {
  ArrowLeft,
  BarChart3,
  Database,
  FileSpreadsheet,
  Globe,
  Lightbulb,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import { PartialDataBanner } from "@/components/ui/StateViews";
import type { ScanRow, Top5CandidateRow } from "@/db/schema";
import type { TransparencyAuditReport } from "@/lib/engine/auditReportBuilder";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import type { PrimaryReportTab } from "./types";
import { ScoreRing } from "./OpportunityVerdictBadge";
import { TONE_CLASSES, cleanTitle, verdictInfo } from "./reportCopy";

const REPORT_TABS: { id: PrimaryReportTab; label: string; icon: LucideIcon }[] = [
  { id: "opportunities", label: "Best ideas", icon: Lightbulb },
  { id: "register", label: "All complaints", icon: Database },
  { id: "cost_matrix", label: "Ad costs", icon: BarChart3 },
  { id: "step1_foundation", label: "Market basics", icon: Globe },
  { id: "audit_log", label: "How we checked", icon: ShieldCheck },
];

export function ReportOverview({
  scan,
  top5Candidates,
  transparencyReport,
  primaryTab,
  exportShareParam,
  onPrimaryTabChange,
  compact = false,
}: {
  scan: ScanRow;
  top5Candidates: Top5CandidateRow[];
  transparencyReport: TransparencyAuditReport;
  primaryTab: PrimaryReportTab;
  exportShareParam: string;
  onPrimaryTabChange: (tab: PrimaryReportTab) => void;
  /** Hide the hero, KPIs and data-quality panel (used while an idea is open). */
  compact?: boolean;
}) {
  const totalItems = transparencyReport.part1Breakdown.totalItems;
  const complaints = transparencyReport.part2ProblemRegister.length;
  const best = top5Candidates[0];
  const bestInfo = best ? verdictInfo(best.verdict) : null;
  const goCount = top5Candidates.filter((c) => c.verdict === "Tier 1 Go").length;

  return (
    <>
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link
            href="/scans"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Saved scans
          </Link>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
            {scan.countryName} market report
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            We read <strong className="font-semibold text-slate-900">{totalItems}</strong> real posts, reviews and
            complaints from {scan.countryName} and picked the{" "}
            <strong className="font-semibold text-slate-900">{top5Candidates.length} best business ideas</strong>.
          </p>
        </div>
        <Button asChild variant="outline" className="min-h-[44px] self-start text-xs font-semibold sm:self-auto">
          <a href={`/api/scans/${scan.id}?format=csv${exportShareParam}`}>
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            Download CSV
          </a>
        </Button>
      </div>

      {scan.status === "completed_with_errors" && (
        <PartialDataBanner
          message={
            scan.errorMessage ||
            "Some data sources failed during this scan, but everything we did find is shown here."
          }
        />
      )}

      {/* Hero: best idea */}
      {!compact && best && bestInfo && (
        <Card className="flex-col gap-4 bg-gradient-to-br from-white to-slate-50 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <ScoreRing score={best.finalScore} verdict={best.verdict} />
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Best idea</p>
              <h2 className="mt-1 text-lg font-semibold leading-snug text-slate-900">{cleanTitle(best.problemTitle)}</h2>
              <p className={cn("mt-1 text-sm font-medium", TONE_CLASSES[bestInfo.tone].text)}>{bestInfo.summary}</p>
            </div>
          </div>
          <div className="flex gap-2 sm:shrink-0">
            <div className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-center">
              <div className="text-lg font-semibold tabular-nums text-emerald-700">
                {goCount}/{top5Candidates.length}
              </div>
              <div className="text-[11px] text-slate-500">ideas got a Go</div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-center">
              <div className="text-lg font-semibold tabular-nums text-slate-900">{complaints}</div>
              <div className="text-[11px] text-slate-500">complaints found</div>
            </div>
          </div>
        </Card>
      )}


      {/* Section tabs */}
      <Tabs value={primaryTab} onValueChange={(v) => onPrimaryTabChange(v as PrimaryReportTab)}>
        <TabsList aria-label="Report sections">
          {REPORT_TABS.map(({ id, label, icon: Icon }) => (
            <TabsTrigger key={id} value={id}>
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
              {id === "register" && (
                <Badge variant="secondary" className="bg-slate-200 px-1.5 text-[10px] tabular-nums">
                  {complaints}
                </Badge>
              )}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </>
  );
}
