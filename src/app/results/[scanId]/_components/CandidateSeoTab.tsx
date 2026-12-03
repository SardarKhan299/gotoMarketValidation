"use client";

import type { ProductMarketingEconomics } from "@/lib/engine/marketingEconomics";
import type { CandidateDetailTab } from "./types";

export function CandidateSeoTab({ detailTab, econ }: {
  detailTab: CandidateDetailTab;
  econ: ProductMarketingEconomics | undefined;
}) {
  return (
    <>
      {/* SUB-TAB 2: SEO KEYWORDS & HOW TO RANK */}
      {detailTab === "seo" && econ && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <span className="font-semibold text-slate-900">
              SEO Keywords &amp; Ranking Costs
            </span>
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
              <span className="rounded border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-800">
                SEO: {econ.totalKeywordSeoMonthlyCost}
              </span>
              <span className="rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800">
                200-Click Test: {econ.gate2PaidTestSprintCost}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
                <tr>
                  <th className="px-3.5 py-2.5">Keyword</th>
                  <th className="px-2.5 py-2.5">Vol</th>
                  <th className="px-2.5 py-2.5">KD / ETA</th>
                  <th className="px-3.5 py-2.5">How to Rank &amp; Backlinks</th>
                  <th className="px-2.5 py-2.5">CPC</th>
                  <th className="px-2.5 py-2.5">SEO/Mo</th>
                  <th className="px-3.5 py-2.5">Top-3 Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {econ.keywords.map((kw) => (
                  <tr key={kw.keyword} className="align-top hover:bg-slate-50">
                    <td className="px-3.5 py-3">
                      <div className="font-mono font-semibold text-slate-900">
                        {kw.keyword}
                      </div>
                      <span className="mt-1 inline-block rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] text-slate-700">
                        {kw.intentType}
                      </span>
                    </td>
                    <td className="px-2.5 py-3 font-mono text-slate-800 tabular-nums">
                      {kw.monthlySearchVolume.toLocaleString()}
                    </td>
                    <td className="px-2.5 py-3 whitespace-nowrap">
                      <div className="font-mono font-semibold text-slate-900">
                        {kw.seoDifficulty}/100
                      </div>
                      <div className="text-[11px] text-slate-600">
                        {kw.estimatedTimeToTop3}
                      </div>
                    </td>
                    <td className="max-w-xs px-3.5 py-3">
                      <div className="text-slate-800">{kw.howToRankPlaybook}</div>
                      <div className="mt-1 text-[11px] text-slate-600">
                        <strong>Links:</strong> {kw.requiredBacklinksAndAuthority}
                      </div>
                    </td>
                    <td className="px-2.5 py-3 font-mono text-slate-800 tabular-nums">
                      {kw.googleAdsCpc}
                    </td>
                    <td className="px-2.5 py-3 font-mono text-slate-800 tabular-nums">
                      {kw.monthlySeoRankingCost}
                    </td>
                    <td className="px-3.5 py-3 font-mono font-semibold text-slate-900 tabular-nums">
                      {kw.totalCostToReachTop3}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <div className="font-semibold text-slate-900">
              SEO Execution Blueprint
            </div>
            <ul className="mt-2 space-y-1.5 text-slate-700">
              {econ.seoExecutionBlueprint.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
