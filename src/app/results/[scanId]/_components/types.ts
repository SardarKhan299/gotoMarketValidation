import type {
  CompetitorAuditRow,
  ExecutionTrackerRow,
  ScanRow,
  Top5CandidateRow,
  ValidationPageRow,
} from "@/db/schema";
import type { TransparencyAuditReport } from "@/lib/engine/auditReportBuilder";
import type { FeasibilityCandidatePayload } from "@/components/FeasibilityGatePanel";

export interface ScanReportResponse {
  scan: ScanRow;
  accessRole?: string;
  viaShare?: boolean;
  top5Candidates: Top5CandidateRow[];
  competitorAudits: CompetitorAuditRow[];
  validationPages: ValidationPageRow[];
  transparencyReport: TransparencyAuditReport;
}

export type PrimaryReportTab =
  | "opportunities"
  | "step1_foundation"
  | "cost_matrix"
  | "register"
  | "audit_log";

export type CandidateDetailTab =
  | "pillars"
  | "feasibility"
  | "seo"
  | "mobile_marketing"
  | "competitors"
  | "phase6";

export type AuditSubTab = "breakdown" | "master_kpis" | "websites" | "queries" | "competitors";

export type ReportUpdateHandler = (report: ScanReportResponse) => void;
export type TrackerUpdateHandler = (tracker: ExecutionTrackerRow) => void;
export type FeasibilityByCandidate = Record<string, FeasibilityCandidatePayload>;
