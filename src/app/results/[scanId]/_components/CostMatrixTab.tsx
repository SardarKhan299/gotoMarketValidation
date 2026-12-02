"use client";

import type { Top5CandidateRow } from "@/db/schema";
import type { MarketCostBenchmark } from "@/lib/engine/marketingEconomics";
import type { TransparencyAuditReport } from "@/lib/engine/auditReportBuilder";
import type { PrimaryReportTab } from "./types";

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
  return (
    <>
      {/* =====================================================================
          TAB 2: MARKET, SEO & MOBILE CPI COST MATRIX
         ===================================================================== */}
      {primaryTab === "cost_matrix" && (
        <div role="tabpanel" className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs">
            <div className="flex flex-col justify-between gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  {mkt.countryName} ({mkt.countryCode}) Market Baseline
                </h2>
                <p className="text-xs text-slate-600">{mkt.marketCompetitivenessIndex}</p>
              </div>
              <span className="font-mono text-xs font-semibold text-slate-900">
                Setup: {mkt.localizationAndComplianceSetupCost}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                <div className="text-[11px] text-slate-600">Search CPC</div>
                <div className="mt-1 font-mono text-sm font-bold text-slate-900">
                  {mkt.avgSearchCpc}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                <div className="text-[11px] text-slate-600">iOS CPI</div>
                <div className="mt-1 font-mono text-sm font-bold text-slate-900">
                  {mkt.avgIosCpi}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                <div className="text-[11px] text-slate-600">Android CPI</div>
                <div className="mt-1 font-mono text-sm font-bold text-slate-900">
                  {mkt.avgAndroidCpi}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                <div className="text-[11px] text-slate-600">1,000 Installs</div>
                <div className="mt-1 font-mono text-xs font-bold text-slate-900">
                  {mkt.costPer1000MobileInstalls}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                <div className="text-[11px] text-slate-600">Test Sprint</div>
                <div className="mt-1 font-mono text-sm font-bold text-emerald-700">
                  {mkt.minGate2ValidationSprintCost}
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white shadow-2xs">
            <div className="border-b border-slate-200 px-6 py-4">
              <h3 className="text-sm font-semibold text-slate-900">
                Top 5 Products — SEO, Mobile CPI &amp; Marketing Budget Comparison
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-3 py-3">ARPU / LTV</th>
                    <th className="px-3 py-3">Blended CAC</th>
                    <th className="px-3 py-3">LTV:CAC</th>
                    <th className="px-3 py-3">iOS / Android CPI</th>
                    <th className="px-3 py-3">1,000 Installs</th>
                    <th className="px-3 py-3">SEO / Mo</th>
                    <th className="px-3 py-3">Budget / Mo</th>
                    <th className="px-4 py-3 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {top5Candidates.map((cand) => {
                    const econ = transparencyReport.top5MarketingEconomics?.[cand.id];
                    if (!econ) return null;
                    return (
                      <tr key={cand.id} className="hover:bg-slate-50">
                        <td className="max-w-xs px-4 py-3">
                          <div className="font-semibold text-slate-900">
                            #{cand.rank} {cand.problemTitle}
                          </div>
                        </td>
                        <td className="px-3 py-3 font-mono text-slate-800 tabular-nums">
                          <div className="font-semibold">{econ.targetMonthlyArpu}</div>
                          <div className="text-[11px] text-slate-600">
                            LTV {econ.estimated24MonthLtv}
                          </div>
                        </td>
                        <td className="px-3 py-3 font-mono text-slate-800 tabular-nums">
                          {econ.blendedCac}
                        </td>
                        <td className="px-3 py-3 font-mono font-bold text-emerald-700 tabular-nums">
                          {econ.ltvToCacRatio}:1
                        </td>
                        <td className="px-3 py-3 font-mono text-slate-800 tabular-nums">
                          <div>{econ.mobileAppInstallEconomics.iosCpi.replace(" / install", "")}</div>
                          <div className="text-[11px] text-slate-600">
                            {econ.mobileAppInstallEconomics.androidCpi.replace(" / install", "")}
                          </div>
                        </td>
                        <td className="px-3 py-3 font-mono text-[11px] text-slate-700">
                          {econ.mobileAppInstallEconomics.budgetFor1000BlendedInstalls.split(" (")[0]}
                        </td>
                        <td className="px-3 py-3 font-mono font-semibold text-slate-900 tabular-nums">
                          {econ.totalKeywordSeoMonthlyCost}
                        </td>
                        <td className="px-3 py-3 font-mono font-bold text-slate-900 tabular-nums">
                          {econ.recommendedMonthlyMarketingBudget}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => onViewPlaybook(cand.rank)}
                            className="inline-flex min-h-[44px] items-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                          >
                            View Playbook
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

    </>
  );
}
