"use client";

import type { Dispatch, SetStateAction } from "react";
import Link from "next/link";
import { ArrowUpRight, Globe, Loader2, Rocket } from "lucide-react";
import type { FeasibilityCandidatePayload } from "@/components/FeasibilityGatePanel";
import type { CompetitorAuditRow, ExecutionTrackerRow, ScanRow, Top5CandidateRow } from "@/db/schema";
import type { MarketCostBenchmark } from "@/lib/engine/marketingEconomics";
import type { TransparencyAuditReport } from "@/lib/engine/auditReportBuilder";
import type { WhyChooseBreakdown } from "@/lib/engine/evaluateBatch";
import type { CandidateDetailTab, ScanReportResponse } from "./types";
import { OpportunityVerdictBadge } from "./OpportunityVerdictBadge";
import { CandidateDetailContent } from "./CandidateDetailContent";

export function CandidateOpportunityDetails({
  scan,
  data,
  competitorAudits,
  transparencyReport,
  activeCandidate,
  detailTab,
  setDetailTab,
  mkt,
  generatingPitchId,
  handleValidateAndPitch,
  pitchError,
  feasibilityByCandidate,
  setFeasibilityByCandidate,
  trackersByCandidate,
  setTrackersByCandidate,
  onOpenRegister,
}: {
  scan: ScanRow;
  data: ScanReportResponse;
  competitorAudits: CompetitorAuditRow[];
  transparencyReport: TransparencyAuditReport;
  activeCandidate: Top5CandidateRow;
  detailTab: CandidateDetailTab;
  setDetailTab: Dispatch<SetStateAction<CandidateDetailTab>>;
  mkt: MarketCostBenchmark;
  generatingPitchId: string | null;
  handleValidateAndPitch: (candidate: Top5CandidateRow) => void;
  pitchError: string | null;
  feasibilityByCandidate: Record<string, FeasibilityCandidatePayload>;
  setFeasibilityByCandidate: Dispatch<SetStateAction<Record<string, FeasibilityCandidatePayload>>>;
  trackersByCandidate: Record<string, ExecutionTrackerRow>;
  setTrackersByCandidate: Dispatch<SetStateAction<Record<string, ExecutionTrackerRow>>>;
  onOpenRegister: (categoryId: string) => void;
}) {
  return (
    <>
            {/* Right 8 Cols: Detail Workspace */}
            <div className="lg:col-span-8">
              {(() => {
                let platforms: string[] = [];
                let killSwitches: string[] = [];
                let whyChoose: WhyChooseBreakdown = {
                  forcingEvent: "",
                  financialStakes: "",
                  provenSpend: "",
                  zeroCacChannel: "",
                  antiFeatureExcluded: "",
                };
                let citedUrls: string[] = [];

                try {
                  platforms = JSON.parse(activeCandidate.platformsJson);
                } catch {
                  platforms = ["Web / SaaS"];
                }
                try {
                  killSwitches = JSON.parse(activeCandidate.killSwitchesJson);
                } catch {
                  killSwitches = [];
                }
                try {
                  whyChoose = JSON.parse(activeCandidate.whyChooseJson);
                } catch {
                  // ignore
                }
                try {
                  citedUrls = JSON.parse(activeCandidate.citedUrlsJson);
                } catch {
                  citedUrls = [];
                }

                const candidateAudits = competitorAudits.filter(
                  (a) => a.candidateId === activeCandidate.id
                );
                const existingValPage = data.validationPages.find(
                  (p) => p.candidateId === activeCandidate.id
                );
                const econ =
                  transparencyReport.top5MarketingEconomics?.[activeCandidate.id];
                const candCategoryMap =
                  transparencyReport.top5CandidateCategories?.[activeCandidate.id];

                return (
                  <div className="rounded-xl border border-slate-200 bg-white shadow-2xs">
                    <div className="border-b border-slate-200 p-6">
                      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold text-white">
                              Rank #{activeCandidate.rank}
                            </span>
                            <OpportunityVerdictBadge
                              verdict={activeCandidate.verdict}
                              score={activeCandidate.finalScore}
                            />
                            {candCategoryMap && (
                              <span
                                className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${candCategoryMap.categoryBadgeClass}`}
                              >
                                {candCategoryMap.categoryLabel}
                              </span>
                            )}
                            {platforms.map((p) => (
                              <span
                                key={p}
                                className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                              >
                                {p}
                              </span>
                            ))}
                          </div>
                          <h2 className="text-lg font-semibold text-slate-900">
                            {activeCandidate.problemTitle}
                          </h2>
                        </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {existingValPage && (
                          <Link
                            href={`/v/${existingValPage.slug}`}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                          >
                            <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Pilot Page</span>
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        )}
                        <button
                          type="button"
                          disabled={generatingPitchId === activeCandidate.id}
                          onClick={() => handleValidateAndPitch(activeCandidate)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
                        >
                          {generatingPitchId === activeCandidate.id ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                              <span>Preparing...</span>
                            </>
                          ) : (
                            <>
                              <Rocket className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Validate & Pitch</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Inner Sub-Tabs (44px Touch Targets) */}
                    {pitchError && (
                      <div
                        role="alert"
                        className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
                      >
                        <strong>Pitch Kit Error:</strong> {pitchError}
                      </div>
                    )}
                    <div
                      role="tablist"
                      aria-label="Opportunity details"
                      className="mt-5 flex flex-wrap gap-4 border-t border-slate-100 pt-2 text-xs"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={detailTab === "pillars"}
                        onClick={() => setDetailTab("pillars")}
                        className={`min-h-[44px] border-b-2 font-semibold transition ${
                          detailTab === "pillars"
                            ? "border-blue-700 text-blue-700"
                            : "border-transparent text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        1. Strategy & 4 Pillars
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={detailTab === "feasibility"}
                        onClick={() => setDetailTab("feasibility")}
                        className={`min-h-[44px] border-b-2 font-semibold transition ${
                          detailTab === "feasibility"
                            ? "border-blue-700 text-blue-700"
                            : "border-transparent text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        3-of-4 Gate
                        {feasibilityByCandidate[activeCandidate.id]
                          ? ` (${feasibilityByCandidate[activeCandidate.id].gate.passCount}/4)`
                          : ""}
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={detailTab === "seo"}
                        onClick={() => setDetailTab("seo")}
                        className={`min-h-[44px] border-b-2 font-semibold transition ${
                          detailTab === "seo"
                            ? "border-blue-700 text-blue-700"
                            : "border-transparent text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        2. SEO Keywords ({econ?.keywords.length ?? 3})
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={detailTab === "mobile_marketing"}
                        onClick={() => setDetailTab("mobile_marketing")}
                        className={`min-h-[44px] border-b-2 font-semibold transition ${
                          detailTab === "mobile_marketing"
                            ? "border-blue-700 text-blue-700"
                            : "border-transparent text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        3. Mobile CPI & Budget
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={detailTab === "competitors"}
                        onClick={() => setDetailTab("competitors")}
                        className={`min-h-[44px] border-b-2 font-semibold transition ${
                          detailTab === "competitors"
                            ? "border-blue-700 text-blue-700"
                            : "border-transparent text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        4. Competitors ({candidateAudits.length})
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={detailTab === "phase6"}
                        onClick={() => setDetailTab("phase6")}
                        className={`min-h-[44px] border-b-2 font-semibold transition ${
                          detailTab === "phase6"
                            ? "border-blue-700 text-blue-700"
                            : "border-transparent text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        Phase 5–6: Smoke &amp; MVP
                      </button>
                    </div>
                  </div>

                  <CandidateDetailContent
                    detailTab={detailTab}
                    scanId={scan.id}
                    data={data}
                    activeCandidate={activeCandidate}
                    mkt={mkt}
                    platforms={platforms}
                    killSwitches={killSwitches}
                    whyChoose={whyChoose}
                    citedUrls={citedUrls}
                    candidateAudits={candidateAudits}
                    econ={econ}
                    candCategoryMap={candCategoryMap}
                    feasibilityByCandidate={feasibilityByCandidate}
                    trackersByCandidate={trackersByCandidate}
                    onFeasibilityUpdated={(next) => setFeasibilityByCandidate((previous) => ({ ...previous, [next.candidateId]: next }))}
                    onTrackerSaved={(saved) => setTrackersByCandidate((previous) => ({ ...previous, [saved.candidateId]: saved }))}
                    onOpenRegister={onOpenRegister}
                  />
                </div>
              );
            })()}
            </div>
    </>
  );
}
