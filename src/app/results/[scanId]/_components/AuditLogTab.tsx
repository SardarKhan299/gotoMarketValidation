"use client";

import { CheckCircle2, CircleDashed, ExternalLink, ShieldCheck, XCircle } from "lucide-react";
import type { TransparencyAuditReport } from "@/lib/engine/auditReportBuilder";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { AuditSubTab, PrimaryReportTab } from "./types";
import { DataQualityPanel } from "./DataQualityPanel";

const CLASS_COLORS: Record<string, string> = {
  A: "bg-emerald-500",
  B: "bg-teal-500",
  C: "bg-blue-500",
  D: "bg-amber-500",
  E: "bg-rose-400",
};

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function AuditLogTab({
  primaryTab,
  auditSubTab,
  transparencyReport,
  onAuditSubTabChange,
}: {
  primaryTab: PrimaryReportTab;
  auditSubTab: AuditSubTab;
  transparencyReport: TransparencyAuditReport;
  onAuditSubTabChange: (tab: AuditSubTab) => void;
}) {
  if (primaryTab !== "audit_log") return null;

  const r = transparencyReport;
  const kpis = r.masterKpiTable ?? [];
  const kpiPassed = kpis.filter((k) => k.passed === true).length;

  return (
    <div role="tabpanel" className="space-y-4">
      <div>
        <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
          <ShieldCheck className="size-4 text-slate-400" aria-hidden="true" />
          How we checked
        </h2>
        <p className="mt-0.5 max-w-2xl text-xs text-slate-500">
          Everything behind this report: what kind of sources we used, every website and search, and the competitors we found.
        </p>
      </div>

      {r.phase1ExitGate && <DataQualityPanel gate={r.phase1ExitGate} />}

      <Tabs value={auditSubTab} onValueChange={(v) => onAuditSubTabChange(v as AuditSubTab)}>
        <TabsList>
          <TabsTrigger value="breakdown">Source types</TabsTrigger>
          <TabsTrigger value="websites">
            Websites <Badge variant="secondary" className="px-1.5 text-[10px]">{r.part4DiscoveryWebsites.length}</Badge>
          </TabsTrigger>
          <TabsTrigger value="queries">
            Searches <Badge variant="secondary" className="px-1.5 text-[10px]">{r.part3ExecutedQueries.length}</Badge>
          </TabsTrigger>
          <TabsTrigger value="competitors">
            Competitors <Badge variant="secondary" className="px-1.5 text-[10px]">{r.part5CompetitiveIntelligence.length}</Badge>
          </TabsTrigger>
          <TabsTrigger value="master_kpis">Scorecard</TabsTrigger>
        </TabsList>

        {/* 1. Source types */}
        <TabsContent value="breakdown" className="space-y-4">
          <Card className="gap-4">
            <CardHeader>
              <CardTitle>How trustworthy are the sources?</CardTitle>
              <CardDescription>
                Class A = people describing their own problem (best). Class E = noise (worst). {r.part1Breakdown.totalItems} items in total.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex h-3 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                {r.part1Breakdown.byClass.map((c) => (
                  <div key={c.evidenceClass} className={CLASS_COLORS[c.evidenceClass] ?? "bg-slate-400"} style={{ width: `${c.percentage}%` }} />
                ))}
              </div>
              <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                {r.part1Breakdown.byClass.map((c) => (
                  <li key={c.evidenceClass} className="rounded-lg border border-slate-200 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 font-semibold text-slate-900">
                        <span className={`size-2.5 rounded-full ${CLASS_COLORS[c.evidenceClass] ?? "bg-slate-400"}`} aria-hidden="true" />
                        Class {c.evidenceClass}
                      </span>
                      <span className="tabular-nums text-slate-600">{c.percentage}%</span>
                    </div>
                    <p className="mt-1 leading-snug text-slate-600">{c.label}</p>
                    <p className="mt-1 text-[11px] tabular-nums text-slate-400">{c.count} items</p>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card className="gap-4">
            <CardHeader>
              <CardTitle>Which platforms the data came from</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {r.part1Breakdown.byPlatform.map((p) => (
                <div key={p.platform} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-900">{p.platform}</span>
                    <span className="tabular-nums text-slate-600">
                      {p.count} · {p.percentage}%
                    </span>
                  </div>
                  <Progress value={p.percentage} indicatorClassName="bg-blue-500" />
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* 2. Websites */}
        <TabsContent value="websites">
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {r.part4DiscoveryWebsites.map((site) => (
              <li key={site.domainHost}>
                <Card className="h-full gap-2 px-4 py-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[13px] font-semibold text-slate-900">{site.domainHost}</span>
                    <Badge variant="secondary" className="tabular-nums">{site.itemCount} pages</Badge>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {site.platforms.map((p) => (
                      <Badge key={p} variant="outline">{p}</Badge>
                    ))}
                    {site.classes.map((c) => (
                      <Badge key={c} variant="outline" className="text-slate-500">Class {c}</Badge>
                    ))}
                  </div>
                  <div className="mt-1 space-y-1">
                    {site.sampleUrls.slice(0, 3).map((u) => (
                      <a
                        key={u}
                        href={u}
                        target="_blank"
                        rel="noreferrer"
                        title={u}
                        className="flex min-h-7 items-center gap-1.5 text-[11px] text-blue-700 hover:underline"
                      >
                        <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
                        <span className="truncate">{u.replace(/^https?:\/\/(www\.)?/, "")}</span>
                      </a>
                    ))}
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        </TabsContent>

        {/* 3. Searches */}
        <TabsContent value="queries">
          <Card className="gap-0 py-0">
            <ul className="max-h-[560px] divide-y divide-slate-100 overflow-y-auto">
              {r.part3ExecutedQueries.map((q, idx) => (
                <li key={q.id} className="flex flex-col gap-1.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span className="mt-0.5 w-6 shrink-0 text-right text-[11px] tabular-nums text-slate-400">{idx + 1}</span>
                    <span className="break-words font-mono text-xs text-slate-800">{q.queryOrEndpoint}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5 pl-8 sm:pl-0">
                    <Badge variant="outline">{q.platform}</Badge>
                    <Badge variant="outline" className="text-slate-500">Class {q.evidenceClass}</Badge>
                    <Badge variant={q.resultsCount > 0 ? "success" : "secondary"} className="tabular-nums">
                      {q.resultsCount} results
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </TabsContent>

        {/* 4. Competitors */}
        <TabsContent value="competitors">
          <ul className="grid gap-3 md:grid-cols-2">
            {r.part5CompetitiveIntelligence.map((comp, idx) => (
              <li key={`${comp.incumbentName}-${idx}`}>
                <Card className="h-full gap-3 px-4 py-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="break-words text-[13px] font-semibold text-slate-900">{comp.incumbentName}</p>
                      <p className="text-[11px] text-slate-500">Pricing: {comp.pricingModel}</p>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <Badge variant="secondary">Idea #{comp.candidateRank}</Badge>
                      <Badge variant="outline">{comp.platform}</Badge>
                    </div>
                  </div>
                  <p className="rounded-lg bg-amber-50/70 p-3 text-xs leading-relaxed text-slate-700">
                    <span className="font-semibold text-amber-900">Weak spot: </span>
                    {comp.verifiedWeakness}
                  </p>
                  <div className="mt-auto flex flex-wrap gap-4 text-xs font-semibold">
                    <a href={comp.competitorUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-8 items-center gap-1 text-blue-700 hover:underline">
                      {hostOf(comp.competitorUrl)} <ExternalLink className="size-3" aria-hidden="true" />
                    </a>
                    <a href={comp.reviewSourceUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-8 items-center gap-1 text-slate-600 hover:underline">
                      Reviews <ExternalLink className="size-3" aria-hidden="true" />
                    </a>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        </TabsContent>

        {/* 5. Scorecard */}
        <TabsContent value="master_kpis">
          <Card className="gap-0 py-0">
            <CardHeader className="border-b border-slate-100 py-4">
              <CardTitle>Scorecard</CardTitle>
              <CardDescription>
                {kpiPassed} of {kpis.length} targets met. The rest are tracked or need a look.
              </CardDescription>
            </CardHeader>

            {/* Mobile list */}
            <ul className="divide-y divide-slate-100 md:hidden">
              {kpis.map((row) => (
                <li key={row.phase} className="space-y-1 px-4 py-3 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-slate-900">{row.phase}</span>
                    <KpiStatus passed={row.passed} />
                  </div>
                  <p className="text-slate-700">{row.metric}</p>
                  <p className="text-slate-500">Target: {row.threshold}</p>
                  <p className="font-mono text-[11px] text-slate-800">Found: {row.observedValue}</p>
                </li>
              ))}
            </ul>

            {/* Desktop table */}
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-5">Stage</TableHead>
                    <TableHead>What we measure</TableHead>
                    <TableHead>Target</TableHead>
                    <TableHead>Found</TableHead>
                    <TableHead className="pr-5 text-right">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {kpis.map((row) => (
                    <TableRow key={row.phase}>
                      <TableCell className="pl-5 align-top font-semibold text-slate-900">{row.phase}</TableCell>
                      <TableCell className="whitespace-normal align-top text-xs text-slate-800">{row.metric}</TableCell>
                      <TableCell className="whitespace-normal align-top text-xs text-slate-600">{row.threshold}</TableCell>
                      <TableCell className="whitespace-normal align-top font-mono text-[11px] text-slate-800">{row.observedValue}</TableCell>
                      <TableCell className="pr-5 text-right align-top">
                        <KpiStatus passed={row.passed} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function KpiStatus({ passed }: { passed: boolean | null | undefined }) {
  if (passed === true)
    return (
      <Badge variant="success">
        <CheckCircle2 aria-hidden="true" /> Met
      </Badge>
    );
  if (passed === false)
    return (
      <Badge variant="destructive">
        <XCircle aria-hidden="true" /> Needs a look
      </Badge>
    );
  return (
    <Badge variant="secondary">
      <CircleDashed aria-hidden="true" /> Tracked
    </Badge>
  );
}
