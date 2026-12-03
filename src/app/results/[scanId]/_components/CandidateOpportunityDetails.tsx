"use client";

import type { Dispatch, SetStateAction } from "react";
import Link from "next/link";
import { ArrowUpRight, Globe, Loader2, Rocket } from "lucide-react";
import type { FeasibilityCandidatePayload } from "@/components/FeasibilityGatePanel";
import type { CompetitorAuditRow, ExecutionTrackerRow, ScanRow, Top5CandidateRow } from "@/db/schema";
import type { MarketCostBenchmark } from "@/lib/engine/marketingEconomics";
import type { TransparencyAuditReport } from "@/lib/engine/auditReportBuilder";
import type { WhyChooseBreakdown } from "@/lib/engine/evaluateBatch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { CandidateDetailTab, ScanReportResponse } from "./types";
import { OpportunityVerdictBadge } from "./OpportunityVerdictBadge";
import { CandidateDetailContent } from "./CandidateDetailContent";
import { TONE_CLASSES, cleanTitle, verdictInfo } from "./reportCopy";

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
            <div>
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

                const gate = feasibilityByCandidate[activeCandidate.id]?.gate;
                const detailTabs: { id: CandidateDetailTab; label: string; tech: string }[] = [
                  { id: "pillars", label: "Why this idea", tech: "Strategy & 4 pillars" },
                  { id: "feasibility", label: gate ? `Quick check (${gate.passCount}/4)` : "Quick check", tech: "3-of-4 feasibility gate" },
                  { id: "seo", label: `Google keywords (${econ?.keywords.length ?? 0})`, tech: "SEO keywords" },
                  { id: "mobile_marketing", label: "Ad budget", tech: "Mobile CPI & budget" },
                  { id: "competitors", label: `Competitors (${candidateAudits.length})`, tech: "Competitor audit" },
                  { id: "phase6", label: "Launch plan", tech: "Phase 5–6: smoke test & MVP" },
                ];
                const info = verdictInfo(activeCandidate.verdict);

                return (
                  <Card className="gap-0 py-0">
                    <div className="border-b border-slate-200 p-5">
                      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                        <div className="min-w-0 space-y-2">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span className="font-semibold text-slate-500">Idea #{activeCandidate.rank}</span>
                            <OpportunityVerdictBadge verdict={activeCandidate.verdict} score={activeCandidate.finalScore} />
                            {candCategoryMap && (
                              <Badge variant="outline" className={`font-semibold ${candCategoryMap.categoryBadgeClass}`}>
                                {candCategoryMap.categoryLabel}
                              </Badge>
                            )}
                          </div>
                          <h2 className="text-xl font-semibold leading-snug tracking-tight text-slate-900">
                            {cleanTitle(activeCandidate.problemTitle)}
                          </h2>
                          <p className={`text-sm font-medium ${TONE_CLASSES[info.tone].text}`}>{info.summary}</p>
                          <p className="text-xs text-slate-500">Build for: {platforms.join(", ")}</p>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          {existingValPage && (
                            <Button asChild variant="outline" className="min-h-[44px] gap-1.5 px-3.5 text-xs font-semibold">
                              <Link href={`/v/${existingValPage.slug}`}>
                                <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                                Test page
                                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                              </Link>
                            </Button>
                          )}
                          <Button
                            type="button"
                            disabled={generatingPitchId === activeCandidate.id}
                            onClick={() => handleValidateAndPitch(activeCandidate)}
                            title="Creates a landing page and pitch to test real demand"
                            className="min-h-[44px] gap-1.5 text-xs font-semibold"
                          >
                            {generatingPitchId === activeCandidate.id ? (
                              <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                                Preparing...
                              </>
                            ) : (
                              <>
                                <Rocket className="h-3.5 w-3.5" aria-hidden="true" />
                                Test this idea
                              </>
                            )}
                          </Button>
                        </div>
                      </div>

                      {pitchError && (
                        <div role="alert" className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                          <strong>Could not create the test kit:</strong> {pitchError}
                        </div>
                      )}
                    </div>

                    <Tabs value={detailTab} onValueChange={(v) => setDetailTab(v as CandidateDetailTab)} className="border-b border-slate-200 px-3 py-2">
                      <TabsList aria-label="Idea details">
                        {detailTabs.map((t) => (
                          <TabsTrigger key={t.id} value={t.id} title={t.tech} className="min-h-[44px] px-2.5">
                            {t.label}
                          </TabsTrigger>
                        ))}
                      </TabsList>
                    </Tabs>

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
                </Card>
              );
            })()}
            </div>
    </>
  );
}
