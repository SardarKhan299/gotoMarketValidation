"use client";

import type { FeasibilityCandidatePayload } from "@/components/FeasibilityGatePanel";
import type {
  CompetitorAuditRow,
  ExecutionTrackerRow,
  Top5CandidateRow,
} from "@/db/schema";
import type { CandidateCategoryMapping } from "@/lib/engine/auditReportBuilder";
import type {
  MarketCostBenchmark,
  ProductMarketingEconomics,
} from "@/lib/engine/marketingEconomics";
import type { WhyChooseBreakdown } from "@/lib/engine/evaluateBatch";
import type { CandidateDetailTab, ScanReportResponse } from "./types";
import { CandidateStrategyTab } from "./CandidateStrategyTab";
import { CandidateSeoTab } from "./CandidateSeoTab";
import { CandidateMobileMarketingTab } from "./CandidateMobileMarketingTab";
import { CandidateCompetitorsTab } from "./CandidateCompetitorsTab";
import { CandidateExecutionTabs } from "./CandidateExecutionTabs";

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
      <CandidateStrategyTab
        detailTab={detailTab}
        activeCandidate={activeCandidate}
        killSwitches={killSwitches}
        whyChoose={whyChoose}
        candCategoryMap={candCategoryMap}
        onOpenRegister={onOpenRegister}
      />
      <CandidateSeoTab detailTab={detailTab} econ={econ} />
      <CandidateMobileMarketingTab detailTab={detailTab} econ={econ} />
      <CandidateCompetitorsTab
        detailTab={detailTab}
        candidateAudits={candidateAudits}
        citedUrls={citedUrls}
      />
      <CandidateExecutionTabs
        detailTab={detailTab}
        scanId={scanId}
        data={data}
        activeCandidate={activeCandidate}
        mkt={mkt}
        platforms={platforms}
        econ={econ}
        feasibilityByCandidate={feasibilityByCandidate}
        trackersByCandidate={trackersByCandidate}
        onFeasibilityUpdated={onFeasibilityUpdated}
        onTrackerSaved={onTrackerSaved}
      />
    </div>
  );
}
