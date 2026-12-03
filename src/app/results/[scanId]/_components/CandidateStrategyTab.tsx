"use client";

import { ArrowUpRight, ExternalLink, XCircle } from "lucide-react";
import type { Top5CandidateRow } from "@/db/schema";
import type { CandidateCategoryMapping } from "@/lib/engine/auditReportBuilder";
import type { WhyChooseBreakdown } from "@/lib/engine/evaluateBatch";
import type { CandidateDetailTab } from "./types";

export function CandidateStrategyTab({ detailTab, activeCandidate, killSwitches, whyChoose, candCategoryMap, onOpenRegister }: {
  detailTab: CandidateDetailTab;
  activeCandidate: Top5CandidateRow;
  killSwitches: string[];
  whyChoose: WhyChooseBreakdown;
  candCategoryMap: CandidateCategoryMapping | undefined;
  onOpenRegister: (categoryId: string) => void;
}) {
  return (
    <>
      {/* SUB-TAB 1: STRATEGY & 4 PILLARS */}
      {detailTab === "pillars" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-6">
            {[
              { label: "Pain (×5)", val: activeCandidate.painScore },
              { label: "WTP (×4)", val: activeCandidate.wtpScore },
              { label: "Freq (×3)", val: activeCandidate.frequencyScore },
              { label: "Space (×3)", val: activeCandidate.whitespaceScore },
              { label: "Organic (×3)", val: activeCandidate.organicScore },
              { label: "Urgency (×2)", val: activeCandidate.urgencyScore },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2.5"
              >
                <div className="text-[11px] text-slate-600">{s.label}</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-slate-900 tabular-nums">
                  {s.val}/5
                </div>
              </div>
            ))}
          </div>

          {killSwitches.length > 0 && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900"
            >
              {killSwitches.map((ks) => (
                <div key={ks} className="flex items-center gap-2 font-semibold">
                  <XCircle className="h-4 w-4 text-rose-700" aria-hidden="true" />
                  <span>{ks}</span>
                </div>
              ))}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 p-4">
              <div className="font-semibold text-slate-900">1. Persona</div>
              <p className="mt-1.5 leading-relaxed text-slate-700">
                {activeCandidate.persona}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 p-4">
              <div className="font-semibold text-slate-900">2. Scenario</div>
              <p className="mt-1.5 leading-relaxed text-slate-700">
                {activeCandidate.problemScenario}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 p-4">
              <div className="font-semibold text-slate-900">3. Current Alternatives</div>
              <p className="mt-1.5 leading-relaxed text-slate-700">
                {activeCandidate.currentAlternatives}
              </p>
            </div>
            <div className="rounded-lg border border-blue-700/30 bg-blue-50/40 p-4">
              <div className="font-semibold text-slate-900">4. Value Proposition (MVP)</div>
              <p className="mt-1.5 leading-relaxed text-slate-800">
                {activeCandidate.valueProposition}
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5">
              <div className="font-semibold text-slate-900">Forcing Event</div>
              <p className="mt-1 leading-relaxed text-slate-700">
                {whyChoose.forcingEvent}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5">
              <div className="font-semibold text-slate-900">Financial Stakes</div>
              <p className="mt-1 leading-relaxed text-slate-700">
                {whyChoose.financialStakes}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5">
              <div className="font-semibold text-slate-900">Proven Spend</div>
              <p className="mt-1 leading-relaxed text-slate-700">
                {whyChoose.provenSpend}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5">
              <div className="font-semibold text-slate-900">$0-CAC Channel</div>
              <p className="mt-1 leading-relaxed text-slate-700">
                {whyChoose.zeroCacChannel}
              </p>
            </div>
          </div>

          {(whyChoose.ideoDesirability || whyChoose.verificationAudit) && (
            <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                Phase 2–4: IDEO DVF Audit &amp; 6-Point Problem Verification
              </div>
              {whyChoose.ideoDesirability && (
                <div className="grid gap-3 sm:grid-cols-3 text-xs">
                  <div className="rounded border border-slate-200 bg-slate-50/70 p-3">
                    <div className="font-semibold text-slate-900">Desirability</div>
                    <p className="mt-1 text-slate-700">{whyChoose.ideoDesirability}</p>
                  </div>
                  <div className="rounded border border-slate-200 bg-slate-50/70 p-3">
                    <div className="font-semibold text-slate-900">Feasibility</div>
                    <p className="mt-1 text-slate-700">{whyChoose.ideoFeasibility}</p>
                  </div>
                  <div className="rounded border border-slate-200 bg-slate-50/70 p-3">
                    <div className="font-semibold text-slate-900">Viability</div>
                    <p className="mt-1 text-slate-700">{whyChoose.ideoViability}</p>
                  </div>
                </div>
              )}
              {whyChoose.verificationAudit && (
                <div className="rounded border border-emerald-200 bg-emerald-50/60 px-3 py-2 font-mono text-[11px] text-emerald-900">
                  <strong>6-Point Check:</strong> {whyChoose.verificationAudit}
                </div>
              )}
              {whyChoose.antiFeatureChecklist && (
                <div className="rounded border border-slate-200 bg-slate-50/70 p-3 text-[11px]">
                  <div className="flex items-center justify-between gap-2 font-semibold text-slate-900">
                    <span>Step 6 · 5-Point Anti-Feature Filter Gate</span>
                    <span
                      className={`rounded px-2 py-0.5 font-mono text-[10px] ${
                        whyChoose.antiFeatureChecklist.passedKillOrPivotGate
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {whyChoose.antiFeatureChecklist.verdictLabel}
                    </span>
                  </div>
                  <div className="mt-2 grid gap-1.5 sm:grid-cols-2 text-slate-700">
                    <div>
                      {whyChoose.antiFeatureChecklist.hardForcingEvent ? "✓" : "✕"} 1. Hard Forcing Event Check
                    </div>
                    <div>
                      {whyChoose.antiFeatureChecklist.painkillerNotVitamin ? "✓" : "✕"} 2. Painkiller vs. Vitamin Audit
                    </div>
                    <div>
                      {whyChoose.antiFeatureChecklist.singleCoreWorkflow ? "✓" : "✕"} 3. Scope Strip Test (1 Core Loop)
                    </div>
                    <div>
                      {whyChoose.antiFeatureChecklist.verifiedWorkaroundSpend ? "✓" : "✕"} 4. Verified Workaround Spend
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {candCategoryMap && candCategoryMap.matchedProblems.length > 0 && (
            <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-800">
                    Real Problems Found in This Category ({candCategoryMap.matchedProblemsCount} Matched)
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-600">
                    Direct real complaints, regulatory triggers &amp; user pain with verified source URLs.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenRegister(candCategoryMap.categoryId)}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-[11px] font-semibold text-blue-700 hover:bg-slate-50"
                >
                  <span>Filter Register by Category</span>
                  <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>

              <div className="space-y-2">
                {candCategoryMap.matchedProblems.map((prob) => (
                  <div
                    key={prob.evidenceCode}
                    className="rounded-lg border border-slate-200 bg-white p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-bold text-slate-900">
                          {prob.evidenceCode}
                        </span>
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${prob.categoryBadgeClass}`}
                        >
                          {prob.categoryLabel}
                        </span>
                        <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] text-slate-700">
                          Class {prob.evidenceClass} · {prob.platform}
                        </span>
                      </div>
                      <span className="font-mono text-[10px] text-slate-500">
                        {prob.publishedDate}
                      </span>
                    </div>
                    <p className="mt-1.5 leading-relaxed text-slate-800">
                      {prob.englishSummary}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
                      <a
                        href={prob.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-blue-700 hover:underline"
                      >
                        <span>{prob.domainHost}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                      </a>
                      <a
                        href={prob.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="max-w-[320px] truncate font-mono text-[10px] text-slate-500 hover:text-blue-700 hover:underline"
                      >
                        {prob.sourceUrl}
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
