"use client";

import type { Dispatch, SetStateAction } from "react";
import { OpportunityCategoryExplorer } from "./OpportunityCategoryExplorer";
import { CandidateOpportunityDetails } from "./CandidateOpportunityDetails";
import { RankedOpportunityList } from "./RankedOpportunityList";
import type { FeasibilityCandidatePayload } from "@/components/FeasibilityGatePanel";
import type {
  CompetitorAuditRow,
  ExecutionTrackerRow,
  ScanRow,
  Top5CandidateRow,
} from "@/db/schema";
import type { MarketCostBenchmark } from "@/lib/engine/marketingEconomics";
import type { TransparencyAuditReport } from "@/lib/engine/auditReportBuilder";
import type {
  CandidateDetailTab,
  PrimaryReportTab,
  ScanReportResponse,
} from "./types";

export interface OpportunitiesTabProps {
  primaryTab: PrimaryReportTab;
  scan: ScanRow;
  data: ScanReportResponse;
  top5Candidates: Top5CandidateRow[];
  competitorAudits: CompetitorAuditRow[];
  transparencyReport: TransparencyAuditReport;
  activeCandidate?: Top5CandidateRow;
  selectedTab1Category: string | null;
  setSelectedTab1Category: Dispatch<SetStateAction<string | null>>;
  onOpenRegister: (categoryId: string) => void;
  setSelectedRank: Dispatch<SetStateAction<number>>;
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
}

export function OpportunitiesTab(props: OpportunitiesTabProps) {
  const {
    primaryTab,
    scan,
    data,
    top5Candidates,
    competitorAudits,
    transparencyReport,
    activeCandidate,
    selectedTab1Category,
    setSelectedTab1Category,
    onOpenRegister,
    setSelectedRank,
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
  } = props;
  return (
    <>
      {/* =====================================================================
          TAB 1: TOP 5 OPPORTUNITIES & CATEGORIZED PROBLEMS FOUND
         ===================================================================== */}
      {primaryTab === "opportunities" && activeCandidate && (
        <div role="tabpanel" className="space-y-6">
          <OpportunityCategoryExplorer
            categories={transparencyReport.categoryBreakdown}
            totalItems={transparencyReport.part1Breakdown.totalItems}
            countryName={scan.countryName}
            selectedCategory={selectedTab1Category}
            onSelectCategory={setSelectedTab1Category}
            onOpenRegister={onOpenRegister}
          />

          <div className="grid gap-6 lg:grid-cols-12">
            <RankedOpportunityList
              candidates={top5Candidates}
              activeRank={activeCandidate.rank}
              transparencyReport={transparencyReport}
              onSelectRank={setSelectedRank}
            />

            <CandidateOpportunityDetails
              scan={scan}
              data={data}
              competitorAudits={competitorAudits}
              transparencyReport={transparencyReport}
              activeCandidate={activeCandidate}
              detailTab={detailTab}
              setDetailTab={setDetailTab}
              mkt={mkt}
              generatingPitchId={generatingPitchId}
              handleValidateAndPitch={handleValidateAndPitch}
              pitchError={pitchError}
              feasibilityByCandidate={feasibilityByCandidate}
              setFeasibilityByCandidate={setFeasibilityByCandidate}
              trackersByCandidate={trackersByCandidate}
              setTrackersByCandidate={setTrackersByCandidate}
              onOpenRegister={onOpenRegister}
            />
          </div>
        </div>
      )}
    </>
  );
}
