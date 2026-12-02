import type { TransparencyAuditReport } from "@/lib/engine/auditReportBuilder";

export type ProblemRegisterItem = TransparencyAuditReport["part2ProblemRegister"][number];
export type ProblemRegisterCategory = TransparencyAuditReport["categoryBreakdown"][number];
