"use client";

import type { Top5CandidateRow } from "@/db/schema";
import type { TransparencyAuditReport } from "@/lib/engine/auditReportBuilder";
import { OpportunityVerdictBadge } from "./OpportunityVerdictBadge";

export function RankedOpportunityList({
  candidates,
  activeRank,
  transparencyReport,
  onSelectRank,
}: {
  candidates: Top5CandidateRow[];
  activeRank: number;
  transparencyReport: TransparencyAuditReport;
  onSelectRank: (rank: number) => void;
}) {
  return (
    <>
            {/* Left 4 Cols: Opportunity List */}
            <div className="space-y-2.5 lg:col-span-4">
              <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                Ranked Opportunities (1–5)
              </div>
              {candidates.map((cand) => {
                const isSelected = cand.rank === activeRank;
                const econ = transparencyReport.top5MarketingEconomics?.[cand.id];
                const catMap = transparencyReport.top5CandidateCategories?.[cand.id];
                return (
                  <button
                    key={cand.id}
                    type="button"
                    aria-current={isSelected ? "true" : undefined}
                    onClick={() => onSelectRank(cand.rank)}
                    className={`min-h-[88px] w-full rounded-xl border p-4 text-left transition ${
                      isSelected
                        ? "border-blue-700 bg-white shadow-sm ring-1 ring-blue-700"
                        : "border-slate-200 bg-white/80 hover:border-slate-300 hover:bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex h-6 w-6 items-center justify-center rounded font-mono text-xs font-bold ${
                            isSelected
                              ? "bg-blue-700 text-white"
                              : "bg-slate-100 text-slate-800"
                          }`}
                        >
                          #{cand.rank}
                        </span>
                        <OpportunityVerdictBadge
                          verdict={cand.verdict}
                          score={cand.finalScore}
                        />
                      </div>
                      {econ && (
                        <span className="font-mono text-[11px] font-semibold text-slate-700">
                          {econ.targetMonthlyArpu}
                        </span>
                      )}
                    </div>
                    {catMap && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${catMap.categoryBadgeClass}`}
                        >
                          {catMap.categoryLabel}
                        </span>
                        <span className="font-mono text-[10px] text-slate-500">
                          {catMap.matchedProblemsCount} problems
                        </span>
                      </div>
                    )}
                    <div className="mt-2 text-xs font-semibold leading-snug text-slate-900">
                      {cand.problemTitle}
                    </div>
                    {econ && (
                      <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2 font-mono text-[11px] text-slate-600">
                        <span>CAC {econ.blendedCac}</span>
                        <span aria-hidden="true">·</span>
                        <span>LTV:CAC {econ.ltvToCacRatio}:1</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          iOS {econ.mobileAppInstallEconomics.iosCpi.replace(" / install", "")}
                        </span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

    </>
  );
}
