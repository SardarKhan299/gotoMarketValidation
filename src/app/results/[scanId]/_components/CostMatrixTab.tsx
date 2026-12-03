"use client";

import { ArrowRight, MousePointerClick, Rocket, Smartphone, Wallet } from "lucide-react";
import type { Top5CandidateRow } from "@/db/schema";
import type { MarketCostBenchmark } from "@/lib/engine/marketingEconomics";
import type { TransparencyAuditReport } from "@/lib/engine/auditReportBuilder";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { PrimaryReportTab } from "./types";
import { cleanTitle, stripPerInstall } from "./reportCopy";

function ratioTone(ratio: string | number): "success" | "warning" | "destructive" {
  const n = Number.parseFloat(String(ratio));
  if (!Number.isFinite(n)) return "warning";
  if (n >= 3) return "success";
  if (n >= 1) return "warning";
  return "destructive";
}

export function CostMatrixTab({
  primaryTab,
  mkt,
  top5Candidates,
  transparencyReport,
  onViewPlaybook,
}: {
  primaryTab: PrimaryReportTab;
  mkt: MarketCostBenchmark;
  top5Candidates: Top5CandidateRow[];
  transparencyReport: TransparencyAuditReport;
  onViewPlaybook: (rank: number) => void;
}) {
  if (primaryTab !== "cost_matrix") return null;

  const rows = top5Candidates
    .map((cand) => ({ cand, econ: transparencyReport.top5MarketingEconomics?.[cand.id] }))
    .filter((r): r is { cand: Top5CandidateRow; econ: NonNullable<typeof r.econ> } => Boolean(r.econ));

  return (
    <div role="tabpanel" className="space-y-6">
      {/* Market baseline */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">What ads cost in {mkt.countryName}</h2>
            <p className="mt-0.5 max-w-2xl text-xs text-slate-500">{mkt.marketCompetitivenessIndex}</p>
          </div>
          <Badge variant="outline" title="Localization & compliance setup cost">
            One-time setup: {mkt.localizationAndComplianceSetupCost}
          </Badge>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard icon={MousePointerClick} label="Google ad click" value={mkt.avgSearchCpc} hint="One click on a search ad" tech="Search CPC" />
          <StatCard icon={Smartphone} label="iPhone install" value={stripPerInstall(mkt.avgIosCpi)} hint="Ad cost per iOS install" tech="iOS CPI" />
          <StatCard icon={Smartphone} label="Android install" value={stripPerInstall(mkt.avgAndroidCpi)} hint="Ad cost per Android install" tech="Android CPI" />
          <StatCard
            icon={Rocket}
            label="Quick demand test"
            value={mkt.minGate2ValidationSprintCost}
            hint={`1,000 installs: ${mkt.costPer1000MobileInstalls}`}
            tech="Gate 2 validation sprint cost"
            tone="success"
          />
        </div>
      </section>

      {/* Per-idea comparison */}
      <Card className="gap-0 py-0">
        <CardHeader className="border-b border-slate-100 py-4">
          <CardTitle className="flex items-center gap-2">
            <Wallet className="size-4 text-slate-400" aria-hidden="true" />
            Cost to grow each idea
          </CardTitle>
          <CardDescription>Compare what each idea earns per customer against what it costs to win one.</CardDescription>
        </CardHeader>

        {/* Mobile: stacked cards */}
        <CardContent className="space-y-3 px-4 py-4 md:hidden">
          {rows.map(({ cand, econ }) => (
            <Card key={cand.id} className="gap-3 bg-slate-50/50 py-4 shadow-none">
              <CardHeader className="px-4">
                <CardTitle className="text-[13px]">
                  <span className="text-slate-400">#{cand.rank}</span> {cleanTitle(cand.problemTitle)}
                </CardTitle>
                <CardAction>
                  <Badge variant={ratioTone(econ.ltvToCacRatio)} title="LTV : CAC">
                    {econ.ltvToCacRatio}x return
                  </Badge>
                </CardAction>
              </CardHeader>
              <CardContent className="px-4">
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                  <div>
                    <dt className="text-slate-500">Customer pays / mo</dt>
                    <dd className="font-semibold tabular-nums text-slate-900">{econ.targetMonthlyArpu}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Cost to win one</dt>
                    <dd className="font-semibold tabular-nums text-slate-900">{econ.blendedCac}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Worth over 2 yrs</dt>
                    <dd className="font-semibold tabular-nums text-slate-900">{econ.estimated24MonthLtv}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Monthly budget</dt>
                    <dd className="font-semibold tabular-nums text-slate-900">{econ.recommendedMonthlyMarketingBudget}</dd>
                  </div>
                </dl>
                <Button variant="outline" size="sm" className="mt-4 w-full min-h-10" onClick={() => onViewPlaybook(cand.rank)}>
                  See marketing plan <ArrowRight aria-hidden="true" />
                </Button>
              </CardContent>
            </Card>
          ))}
        </CardContent>

        {/* Desktop: table */}
        <div className="hidden md:block">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-5">Idea</TableHead>
                <TableHead title="ARPU / 24-month LTV">Customer pays</TableHead>
                <TableHead title="Blended CAC">Cost to win one</TableHead>
                <TableHead title="LTV : CAC">Return</TableHead>
                <TableHead title="iOS / Android CPI">App install</TableHead>
                <TableHead title="Total keyword SEO monthly cost">Google SEO / mo</TableHead>
                <TableHead title="Recommended monthly marketing budget">Budget / mo</TableHead>
                <TableHead className="pr-5 text-right">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(({ cand, econ }) => (
                <TableRow key={cand.id}>
                  <TableCell className="max-w-[260px] py-3 pl-5 align-top">
                    <div className="flex items-start gap-2">
                      <span className="mt-0.5 text-xs font-semibold text-slate-400">#{cand.rank}</span>
                      <span className="whitespace-normal text-[13px] font-semibold leading-snug text-slate-900">
                        {cleanTitle(cand.problemTitle)}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="py-3 align-top tabular-nums">
                    <div className="font-semibold text-slate-900">{econ.targetMonthlyArpu}</div>
                    <div className="text-[11px] text-slate-500">2 yrs: {econ.estimated24MonthLtv}</div>
                  </TableCell>
                  <TableCell className="py-3 align-top tabular-nums text-slate-800">{econ.blendedCac}</TableCell>
                  <TableCell className="py-3 align-top">
                    <Badge variant={ratioTone(econ.ltvToCacRatio)}>{econ.ltvToCacRatio}x</Badge>
                  </TableCell>
                  <TableCell className="py-3 align-top text-xs tabular-nums text-slate-800">
                    <div>iPhone {stripPerInstall(econ.mobileAppInstallEconomics.iosCpi)}</div>
                    <div className="text-slate-500">Android {stripPerInstall(econ.mobileAppInstallEconomics.androidCpi)}</div>
                  </TableCell>
                  <TableCell className="py-3 align-top tabular-nums text-slate-800">{econ.totalKeywordSeoMonthlyCost}</TableCell>
                  <TableCell className="py-3 align-top font-semibold tabular-nums text-slate-900">
                    {econ.recommendedMonthlyMarketingBudget}
                  </TableCell>
                  <TableCell className="py-3 pr-5 text-right align-top">
                    <Button variant="outline" size="sm" onClick={() => onViewPlaybook(cand.rank)}>
                      Plan <ArrowRight aria-hidden="true" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <p className="border-t border-slate-100 px-5 py-3 text-[11px] text-slate-500">
          <strong className="text-slate-700">Return</strong> = what a customer pays over 2 years ÷ what it costs to win them. Above 3x is healthy.
        </p>
      </Card>
    </div>
  );
}
