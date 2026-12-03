"use client";

import { ExecutionPhase56Panel } from "@/components/ExecutionPhase56Panel";
import { FeasibilityGatePanel, type FeasibilityCandidatePayload } from "@/components/FeasibilityGatePanel";
import type { ExecutionTrackerRow, Top5CandidateRow } from "@/db/schema";
import type { MarketCostBenchmark, ProductMarketingEconomics } from "@/lib/engine/marketingEconomics";
import type { CandidateDetailTab, ScanReportResponse } from "./types";

export function CandidateExecutionTabs({ detailTab, scanId, data, activeCandidate, mkt, platforms, econ, feasibilityByCandidate, trackersByCandidate, onFeasibilityUpdated, onTrackerSaved }: {
  detailTab: CandidateDetailTab;
  scanId: string;
  data: ScanReportResponse;
  activeCandidate: Top5CandidateRow;
  mkt: MarketCostBenchmark;
  platforms: string[];
  econ: ProductMarketingEconomics | undefined;
  feasibilityByCandidate: Record<string, FeasibilityCandidatePayload>;
  trackersByCandidate: Record<string, ExecutionTrackerRow>;
  onFeasibilityUpdated: (payload: FeasibilityCandidatePayload) => void;
  onTrackerSaved: (tracker: ExecutionTrackerRow) => void;
}) {
  return (
    <>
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
    </>
  );
}
