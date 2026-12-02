"use client";

import { ExecutionPhase56Panel } from "@/components/ExecutionPhase56Panel";
import { FeasibilityGatePanel, type FeasibilityCandidatePayload } from "@/components/FeasibilityGatePanel";
import { ArrowUpRight, ExternalLink, Smartphone, XCircle } from "lucide-react";
import type { CompetitorAuditRow, ExecutionTrackerRow, Top5CandidateRow } from "@/db/schema";
import type { CandidateCategoryMapping } from "@/lib/engine/auditReportBuilder";
import type { ProductMarketingEconomics, MarketCostBenchmark } from "@/lib/engine/marketingEconomics";
import type { WhyChooseBreakdown } from "@/lib/engine/evaluateBatch";
import type { CandidateDetailTab, ScanReportResponse } from "./types";

export function CandidateDetailContent({
  detailTab,
  scanId,
  data,
  activeCandidate,
  mkt,
  platforms,
  killSwitches,
  whyChoose,
  citedUrls,
  candidateAudits,
  econ,
  candCategoryMap,
  feasibilityByCandidate,
  trackersByCandidate,
  onFeasibilityUpdated,
  onTrackerSaved,
  onOpenRegister,
}: {
  detailTab: CandidateDetailTab;
  scanId: string;
  data: ScanReportResponse;
  activeCandidate: Top5CandidateRow;
  mkt: MarketCostBenchmark;
  platforms: string[];
  killSwitches: string[];
  whyChoose: WhyChooseBreakdown;
  citedUrls: string[];
  candidateAudits: CompetitorAuditRow[];
  econ: ProductMarketingEconomics | undefined;
  candCategoryMap: CandidateCategoryMapping | undefined;
  feasibilityByCandidate: Record<string, FeasibilityCandidatePayload>;
  trackersByCandidate: Record<string, ExecutionTrackerRow>;
  onFeasibilityUpdated: (payload: FeasibilityCandidatePayload) => void;
  onTrackerSaved: (tracker: ExecutionTrackerRow) => void;
  onOpenRegister: (categoryId: string) => void;
}) {
  return (
                  <div role="tabpanel" className="p-6 text-xs">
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

                    {/* SUB-TAB 3: MOBILE CPI & MARKETING BUDGET */}
                    {detailTab === "mobile_marketing" && econ && (
                      <div className="space-y-6">
                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-6">
                          <div className="rounded-lg border border-slate-200 p-3">
                            <div className="text-[11px] text-slate-600">ARPU</div>
                            <div className="mt-1 font-mono text-xs font-bold text-slate-900">
                              {econ.targetMonthlyArpu}
                            </div>
                          </div>
                          <div className="rounded-lg border border-slate-200 p-3">
                            <div className="text-[11px] text-slate-600">24-Mo LTV</div>
                            <div className="mt-1 font-mono text-xs font-bold text-slate-900">
                              {econ.estimated24MonthLtv}
                            </div>
                          </div>
                          <div className="rounded-lg border border-slate-200 p-3">
                            <div className="text-[11px] text-slate-600">Paid CAC</div>
                            <div className="mt-1 font-mono text-xs font-bold text-slate-900">
                              {econ.paidSearchCac}
                            </div>
                          </div>
                          <div className="rounded-lg border border-slate-200 p-3">
                            <div className="text-[11px] text-slate-600">Organic CAC</div>
                            <div className="mt-1 font-mono text-xs font-bold text-emerald-700">
                              {econ.organicCommunityCac}
                            </div>
                          </div>
                          <div className="rounded-lg border border-slate-900 bg-slate-50 p-3">
                            <div className="text-[11px] font-medium text-slate-700">
                              Blended CAC
                            </div>
                            <div className="mt-1 font-mono text-xs font-bold text-slate-900">
                              {econ.blendedCac}
                            </div>
                          </div>
                          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                            <div className="text-[11px] text-emerald-800">LTV : CAC</div>
                            <div className="mt-1 font-mono text-xs font-bold text-emerald-900">
                              {econ.ltvToCacRatio}:1
                            </div>
                          </div>
                        </div>

                        <div>
                          <div className="mb-2.5 flex items-center justify-between">
                            <span className="font-semibold text-slate-900">
                              Mobile App Install Costs (iOS &amp; Android)
                            </span>
                            <span className="font-mono text-xs font-semibold text-slate-700">
                              Blended CPI: {econ.mobileAppInstallEconomics.blendedAsoPlusPaidCpi}
                            </span>
                          </div>

                          <div className="grid gap-3 sm:grid-cols-3">
                            <div className="rounded-lg border border-slate-200 p-3.5">
                              <div className="flex items-center gap-1.5 text-slate-600">
                                <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>iOS CPI (ASA)</span>
                              </div>
                              <div className="mt-1 font-mono text-base font-bold text-slate-900 tabular-nums">
                                {econ.mobileAppInstallEconomics.iosCpi}
                              </div>
                              <div className="mt-1 text-[11px] text-slate-600">
                                {econ.mobileAppInstallEconomics.iosCostPerTap}
                              </div>
                            </div>

                            <div className="rounded-lg border border-slate-200 p-3.5">
                              <div className="flex items-center gap-1.5 text-slate-600">
                                <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Android CPI</span>
                              </div>
                              <div className="mt-1 font-mono text-base font-bold text-slate-900 tabular-nums">
                                {econ.mobileAppInstallEconomics.androidCpi}
                              </div>
                              <div className="mt-1 text-[11px] text-slate-600">
                                {econ.mobileAppInstallEconomics.androidCostPerClick}
                              </div>
                            </div>

                            <div className="rounded-lg border border-slate-200 p-3.5">
                              <div className="text-slate-600">Cost / Paid Subscriber</div>
                              <div className="mt-1 font-mono text-base font-bold text-emerald-700 tabular-nums">
                                {econ.mobileAppInstallEconomics.costPerPaidMobileSubscriber}
                              </div>
                              <div className="mt-1 text-[11px] text-slate-600">
                                Trial: {econ.mobileAppInstallEconomics.costPerTrialStart}
                              </div>
                            </div>
                          </div>

                          <div className="mt-3 grid gap-3 sm:grid-cols-2">
                            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
                              <div className="text-[11px] text-slate-600">
                                1,000 Paid Installs
                              </div>
                              <div className="mt-0.5 font-mono text-sm font-bold text-slate-900">
                                {econ.mobileAppInstallEconomics.budgetFor1000PaidInstalls}
                              </div>
                            </div>
                            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
                              <div className="text-[11px] text-slate-600">
                                1,000 Blended Installs (w/ ASO)
                              </div>
                              <div className="mt-0.5 font-mono text-sm font-bold text-emerald-800">
                                {econ.mobileAppInstallEconomics.budgetFor1000BlendedInstalls}
                              </div>
                            </div>
                          </div>

                          <div className="mt-3 rounded-lg border border-slate-200 p-3.5">
                            <div className="font-mono text-xs font-semibold text-slate-900">
                              {econ.mobileAppInstallEconomics.asoTitleAndSubtitleKeywords}
                            </div>
                            <p className="mt-1.5 text-slate-700">
                              <strong>ASO Strategy:</strong>{" "}
                              {econ.mobileAppInstallEconomics.asoRankingPlaybook}
                            </p>
                          </div>
                        </div>

                        <div>
                          <div className="mb-2.5 flex items-center justify-between">
                            <span className="font-semibold text-slate-900">
                              Monthly Marketing Budget Split
                            </span>
                            <span className="font-mono text-xs font-bold text-slate-900">
                              {econ.recommendedMonthlyMarketingBudget}
                            </span>
                          </div>
                          <div className="grid gap-2.5 sm:grid-cols-3">
                            {econ.channelBudgetSplit.map((ch) => (
                              <div
                                key={ch.channel}
                                className="rounded-lg border border-slate-200 p-3.5"
                              >
                                <div className="flex items-center justify-between font-mono text-xs font-bold text-slate-900">
                                  <span>{ch.monthlySpend}</span>
                                  <span className="text-slate-600">{ch.sharePct}%</span>
                                </div>
                                <div className="mt-1 font-semibold text-slate-800">
                                  {ch.channel}
                                </div>
                                <p className="mt-1 text-[11px] text-slate-600">
                                  {ch.expectedYield}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* SUB-TAB 4: COMPETITORS & CITATIONS */}
                    {detailTab === "competitors" && (
                      <div className="space-y-6">
                        <div className="overflow-x-auto rounded-lg border border-slate-200">
                          <table className="w-full text-left text-xs">
                            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
                              <tr>
                                <th className="px-3.5 py-2.5">Incumbent</th>
                                <th className="px-3.5 py-2.5">Platform</th>
                                <th className="px-3.5 py-2.5">Pricing</th>
                                <th className="px-3.5 py-2.5">Verified Weakness</th>
                                <th className="px-3.5 py-2.5">Links</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {candidateAudits.map((comp) => (
                                <tr key={comp.id} className="hover:bg-slate-50">
                                  <td className="px-3.5 py-3 font-semibold text-slate-900">
                                    {comp.incumbentName}
                                  </td>
                                  <td className="px-3.5 py-3 text-slate-700">
                                    {comp.platform}
                                  </td>
                                  <td className="px-3.5 py-3 font-mono text-[11px] text-slate-700">
                                    {comp.pricingModel}
                                  </td>
                                  <td className="px-3.5 py-3 text-slate-700">
                                    {comp.verifiedWeakness}
                                  </td>
                                  <td className="whitespace-nowrap px-3.5 py-3">
                                    <a
                                      href={comp.competitorUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="mr-3 inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
                                    >
                                      Site <ExternalLink className="h-3 w-3" aria-hidden="true" />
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

                        <div>
                          <div className="mb-2 font-semibold text-slate-900">
                            Cited Primary URLs ({citedUrls.length})
                          </div>
                          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                            {citedUrls.map((u) => (
                              <li key={u} className="px-3.5 py-2.5 font-mono text-[11px]">
                                <a
                                  href={u}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1.5 text-slate-700 hover:text-blue-700 hover:underline"
                                >
                                  <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  <span className="break-all">{u}</span>
                                </a>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}

                    {/* SUB-TAB 1B: ZERO-COST 3-OF-4 FEASIBILITY GATE */}
                    {detailTab === "feasibility" && (
                      <FeasibilityGatePanel
                        scanId={scanId}
                        candidateId={activeCandidate.id}
                        initialData={feasibilityByCandidate[activeCandidate.id] ?? null}
                        readOnly={
                          Boolean(data.viaShare) || data.accessRole === "read_only_client"
                        }
                        onUpdated={onFeasibilityUpdated}
                      />
                    )}

                    {/* SUB-TAB 5: PHASE 5–6 SMOKE TEST & MVP BENCHMARKS */}
                    {detailTab === "phase6" && (
                      <ExecutionPhase56Panel
                        scanId={scanId}
                        candidateId={activeCandidate.id}
                        currencySymbol={mkt.currencySymbol}
                        isMobilePrimary={!platforms.includes("Web / SaaS")}
                        recommendedBudgetLabel={
                          econ?.gate2PaidTestSprintCost ?? mkt.minGate2ValidationSprintCost
                        }
                        savedTracker={trackersByCandidate[activeCandidate.id] ?? null}
                        onSaved={onTrackerSaved}
                      />
                    )}
                  </div>
  );
}
