"use client";

import { ExternalLink } from "lucide-react";
import type { TransparencyAuditReport } from "@/lib/engine/auditReportBuilder";
import type { AuditSubTab, PrimaryReportTab } from "./types";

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
  return (
    <>
      {/* =====================================================================
          TAB 4: 5-PART TRANSPARENCY & QUERY LOG
         ===================================================================== */}
      {primaryTab === "audit_log" && (
        <div role="tabpanel" className="rounded-xl border border-slate-200 bg-white shadow-2xs">
          <div className="border-b border-slate-200 px-6 pt-4">
            <h2 className="text-sm font-semibold text-slate-900">
              End-of-Report Transparency Audit
            </h2>
            <div role="tablist" aria-label="Audit sections" className="mt-3 flex flex-wrap gap-5 text-xs">
              <button
                type="button"
                role="tab"
                aria-selected={auditSubTab === "breakdown"}
                onClick={() => onAuditSubTabChange("breakdown")}
                className={`min-h-[44px] border-b-2 font-semibold transition ${
                  auditSubTab === "breakdown"
                    ? "border-blue-700 text-blue-700"
                    : "border-transparent text-slate-600 hover:text-slate-900"
                }`}
              >
                1. Class &amp; Platform
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={auditSubTab === "websites"}
                onClick={() => onAuditSubTabChange("websites")}
                className={`min-h-[44px] border-b-2 font-semibold transition ${
                  auditSubTab === "websites"
                    ? "border-blue-700 text-blue-700"
                    : "border-transparent text-slate-600 hover:text-slate-900"
                }`}
              >
                2. Websites ({transparencyReport.part4DiscoveryWebsites.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={auditSubTab === "queries"}
                onClick={() => onAuditSubTabChange("queries")}
                className={`min-h-[44px] border-b-2 font-semibold transition ${
                  auditSubTab === "queries"
                    ? "border-blue-700 text-blue-700"
                    : "border-transparent text-slate-600 hover:text-slate-900"
                }`}
              >
                3. Queries ({transparencyReport.part3ExecutedQueries.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={auditSubTab === "competitors"}
                onClick={() => onAuditSubTabChange("competitors")}
                className={`min-h-[44px] border-b-2 font-semibold transition ${
                  auditSubTab === "competitors"
                    ? "border-blue-700 text-blue-700"
                    : "border-transparent text-slate-600 hover:text-slate-900"
                }`}
              >
                4. Competitor URLs ({transparencyReport.part5CompetitiveIntelligence.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={auditSubTab === "master_kpis"}
                onClick={() => onAuditSubTabChange("master_kpis")}
                className={`min-h-[44px] border-b-2 font-semibold transition ${
                  auditSubTab === "master_kpis"
                    ? "border-blue-700 text-blue-700"
                    : "border-transparent text-slate-600 hover:text-slate-900"
                }`}
              >
                5. Master KPI Scorecard
              </button>
            </div>
          </div>

          <div role="tabpanel" className="p-6 text-xs">
            {auditSubTab === "breakdown" && (
              <div className="space-y-6">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  {transparencyReport.part1Breakdown.byClass.map((cls) => (
                    <div
                      key={cls.evidenceClass}
                      className="rounded-lg border border-slate-200 p-4"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-slate-900">
                          Class {cls.evidenceClass}
                        </span>
                        <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                          {cls.count} ({cls.percentage}%)
                        </span>
                      </div>
                      <p className="mt-1.5 text-slate-600">{cls.label}</p>
                    </div>
                  ))}
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  {transparencyReport.part1Breakdown.byPlatform.map((plat) => (
                    <div
                      key={plat.platform}
                      className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3"
                    >
                      <span className="font-semibold text-slate-900">{plat.platform}</span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {plat.count} ({plat.percentage}%)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {auditSubTab === "websites" && (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {transparencyReport.part4DiscoveryWebsites.map((site) => (
                  <div
                    key={site.domainHost}
                    className="rounded-lg border border-slate-200 p-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-semibold text-slate-900">
                        {site.domainHost}
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-800">
                        {site.itemCount} URLs
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-600">
                      Classes: {site.classes.join(", ")} · {site.platforms.join(", ")}
                    </div>
                    <div className="mt-2 space-y-1">
                      {site.sampleUrls.map((u) => (
                        <a
                          key={u}
                          href={u}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1 truncate font-mono text-[11px] text-blue-700 hover:underline"
                        >
                          <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span className="truncate">{u}</span>
                        </a>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {auditSubTab === "queries" && (
              <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                {transparencyReport.part3ExecutedQueries.map((q, idx) => (
                  <div
                    key={q.id}
                    className="flex flex-col justify-between gap-2 px-4 py-2.5 font-mono text-[11px] sm:flex-row sm:items-center"
                  >
                    <div className="space-x-2">
                      <span className="text-slate-600">#{idx + 1}</span>
                      <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] text-slate-800">
                        Class {q.evidenceClass} · {q.platform}
                      </span>
                      <span className="text-slate-900">{q.queryOrEndpoint}</span>
                    </div>
                    <div className="shrink-0 text-slate-600">
                      {q.resultsCount} results
                    </div>
                  </div>
                ))}
              </div>
            )}

            {auditSubTab === "competitors" && (
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
                    <tr>
                      <th className="px-3.5 py-2.5">Rank</th>
                      <th className="px-3.5 py-2.5">Incumbent</th>
                      <th className="px-3.5 py-2.5">Platform</th>
                      <th className="px-3.5 py-2.5">Pricing</th>
                      <th className="px-3.5 py-2.5">Verified Weakness</th>
                      <th className="px-3.5 py-2.5">URLs</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {transparencyReport.part5CompetitiveIntelligence.map((comp, idx) => (
                      <tr key={`${comp.incumbentName}-${idx}`}>
                        <td className="px-3.5 py-2.5 font-mono font-semibold text-slate-900">
                          #{comp.candidateRank}
                        </td>
                        <td className="px-3.5 py-2.5 font-semibold text-slate-900">
                          {comp.incumbentName}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-700">{comp.platform}</td>
                        <td className="px-3.5 py-2.5 font-mono text-[11px] text-slate-700">
                          {comp.pricingModel}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-700">
                          {comp.verifiedWeakness}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-2.5">
                          <a
                            href={comp.competitorUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="mr-3 inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
                          >
                            Pricing <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                          <a
                            href={comp.reviewSourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:underline"
                          >
                            Reviews <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {auditSubTab === "master_kpis" && transparencyReport.masterKpiTable && (
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Phase / Milestone</th>
                      <th className="px-3 py-3">Key Metric / KPI</th>
                      <th className="px-3 py-3">Target Threshold</th>
                      <th className="px-3 py-3">Observed</th>
                      <th className="px-4 py-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {transparencyReport.masterKpiTable.map((row) => (
                      <tr key={row.phase} className="hover:bg-slate-50">
                        <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-900">
                          {row.phase}
                        </td>
                        <td className="px-3 py-3 text-slate-800">{row.metric}</td>
                        <td className="px-3 py-3 text-slate-600">{row.threshold}</td>
                        <td className="px-3 py-3 font-mono text-[11px] text-slate-800">
                          {row.observedValue}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <span
                            className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                              row.passed === true
                                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                : row.passed === false
                                  ? "border-rose-200 bg-rose-50 text-rose-800"
                                  : "border-slate-200 bg-slate-50 text-slate-700"
                            }`}
                          >
                            {row.passed === true
                              ? "PASS"
                              : row.passed === false
                                ? "REVIEW"
                                : "TRACKED"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

    </>
  );
}
