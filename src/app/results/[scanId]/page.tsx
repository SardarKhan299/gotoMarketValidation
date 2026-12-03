"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import {
  setActiveAnalyticsSection,
  trackAppEvent,
} from "@/components/AnalyticsTracker";
import type {
  ExecutionTrackerRow,
  Top5CandidateRow,
  ValidationPageRow,
} from "@/db/schema";
import type { FeasibilityCandidatePayload } from "@/components/FeasibilityGatePanel";
import { ProblemRegister } from "@/components/workspace/problem-register/ProblemRegister";
import { Step1FoundationTab } from "./_components/Step1FoundationTab";
import { ReportOverview } from "./_components/ReportOverview";
import { OpportunitiesTab } from "./_components/OpportunitiesTab";
import { CostMatrixTab } from "./_components/CostMatrixTab";
import { AuditLogTab } from "./_components/AuditLogTab";
import { ValidationKitDrawer } from "./_components/ValidationKitDrawer";
import type {
  AuditSubTab,
  CandidateDetailTab,
  PrimaryReportTab,
  ScanReportResponse,
} from "./_components/types";
import {
  ErrorState,
  PermissionDeniedState,
} from "@/components/ui/StateViews";
import { Loader2 } from "lucide-react";

export default function ScanResultsPage() {
  const params = useParams<{ scanId: string }>();
  const scanId = params?.scanId ?? "";

  const [data, setData] = useState<ScanReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isForbidden, setIsForbidden] = useState(false);
  const [shareTokenParam, setShareTokenParam] = useState<string | null>(null);
  const [primaryTab, setPrimaryTab] = useState<PrimaryReportTab>("opportunities");
  const [selectedRank, setSelectedRank] = useState<number>(1);
  const [ideaOpen, setIdeaOpen] = useState(false);
  const [detailTab, setDetailTab] = useState<CandidateDetailTab>("pillars");
  const [auditSubTab, setAuditSubTab] = useState<AuditSubTab>("breakdown");
  const [registerCategoryId, setRegisterCategoryId] = useState<string | null>(null);
  const [drawerCandidate, setDrawerCandidate] = useState<Top5CandidateRow | null>(null);
  const [activeValidationPage, setActiveValidationPage] =
    useState<ValidationPageRow | null>(null);
  const [generatingPitchId, setGeneratingPitchId] = useState<string | null>(null);
  const [pitchError, setPitchError] = useState<string | null>(null);
  const [trackersByCandidate, setTrackersByCandidate] = useState<
    Record<string, ExecutionTrackerRow>
  >({});
  const [feasibilityByCandidate, setFeasibilityByCandidate] = useState<
    Record<string, FeasibilityCandidatePayload>
  >({});
  const initialAnalyticsMount = useRef(true);

  useEffect(() => {
    const section =
      primaryTab === "opportunities"
        ? `results_${primaryTab}_${detailTab}`
        : `results_${primaryTab}`;
    setActiveAnalyticsSection(section);
    if (initialAnalyticsMount.current) {
      initialAnalyticsMount.current = false;
      return;
    }
    void trackAppEvent({
      section,
      eventType: "tab_switch",
    });
  }, [primaryTab, detailTab]);

  const loadReport = useCallback(async () => {
    if (!scanId) return;
    setLoading(true);
    setError(null);
    setIsForbidden(false);
    const urlShare =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("share")
        : null;
    setShareTokenParam(urlShare);
    const shareSuffix = urlShare ? `?share=${encodeURIComponent(urlShare)}` : "";
    try {
      const res = await fetch(`/api/scans/${scanId}${shareSuffix}`);
      const json = (await res.json()) as ScanReportResponse & {
        error?: string;
        details?: string;
      };
      if (res.status === 403) {
        setIsForbidden(true);
        setError(json.error || "Access denied to this research snapshot");
        return;
      }
      if (!res.ok) {
        throw new Error(json.details || json.error || "Failed to load scan report");
      }
      setData(json);
      const execQuery = urlShare
        ? `?scanId=${encodeURIComponent(scanId)}&share=${encodeURIComponent(urlShare)}`
        : `?scanId=${encodeURIComponent(scanId)}`;
      void fetch(`/api/execution${execQuery}`)
        .then((r) => (r.ok ? (r.json() as Promise<{ trackers?: ExecutionTrackerRow[] }>) : null))
        .then((execJson) => {
          if (execJson?.trackers) {
            const map: Record<string, ExecutionTrackerRow> = {};
            for (const tr of execJson.trackers) {
              map[tr.candidateId] = tr;
            }
            setTrackersByCandidate(map);
          }
        })
        .catch(() => {});
      void fetch(`/api/scans/${scanId}/feasibility${shareSuffix}`)
        .then((r) =>
          r.ok
            ? (r.json() as Promise<{
                gatesByCandidate?: Record<string, FeasibilityCandidatePayload>;
              }>)
            : null
        )
        .then((fgJson) => {
          if (fgJson?.gatesByCandidate) {
            setFeasibilityByCandidate(fgJson.gatesByCandidate);
          }
        })
        .catch(() => {});
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [scanId]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  useEffect(() => {
    if (!drawerCandidate) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDrawerCandidate(null);
        setActiveValidationPage(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerCandidate]);

  const handleDrawerInterviewUpdate = async (
    action: "record_interview_confirmed" | "record_interview_rejected"
  ) => {
    if (!activeValidationPage) return;
    const res = await fetch("/api/validate", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug: activeValidationPage.slug, action }),
    });
    if (res.ok) {
      const json = (await res.json()) as { validationPage?: ValidationPageRow };
      if (json.validationPage) {
        setActiveValidationPage(json.validationPage);
        setData((prev) =>
          prev
            ? {
                ...prev,
                validationPages: prev.validationPages.map((p) =>
                  p.id === json.validationPage!.id ? json.validationPage! : p
                ),
              }
            : prev
        );
      }
    }
  };

  const handleValidateAndPitch = async (candidate: Top5CandidateRow) => {
    setGeneratingPitchId(candidate.id);
    setPitchError(null);
    setDrawerCandidate(candidate);
    try {
      const existing = data?.validationPages.find((p) => p.candidateId === candidate.id);
      if (existing) {
        setActiveValidationPage(existing);
        return;
      }
      const res = await fetch("/api/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ candidateId: candidate.id }),
      });
      const json = (await res.json()) as {
        validationPage?: ValidationPageRow;
        error?: string;
        details?: string;
      };
      if (!res.ok || !json.validationPage) {
        throw new Error(json.details || json.error || "Failed to generate pitch kit");
      }
      setActiveValidationPage(json.validationPage);
      setData((prev) =>
        prev
          ? {
              ...prev,
              validationPages: [...prev.validationPages, json.validationPage!],
            }
          : prev
      );
    } catch (err) {
      setPitchError(err instanceof Error ? err.message : String(err));
      setDrawerCandidate(null);
    } finally {
      setGeneratingPitchId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-slate-700">
        <Loader2 className="h-6 w-6 animate-spin text-blue-700" aria-hidden="true" />
        <p className="text-xs font-medium text-slate-600">Loading market report...</p>
      </div>
    );
  }

  if (isForbidden) {
    return (
      <PermissionDeniedState
        title="Snapshot access restricted"
        message={
          error ||
          "This scan belongs to a different workspace or its client share link has expired or been revoked."
        }
      />
    );
  }

  if (error || !data) {
    return (
      <ErrorState
        title="Unable to load scan report"
        message={error ?? "Unknown error"}
        onRetry={() => void loadReport()}
      />
    );
  }

  const { scan, top5Candidates, competitorAudits, transparencyReport } = data;
  const exportShareParam = shareTokenParam
    ? `&share=${encodeURIComponent(shareTokenParam)}`
    : "";
  const mkt = transparencyReport.marketCostBenchmark;
  const activeCandidate =
    top5Candidates.find((c) => c.rank === selectedRank) ?? top5Candidates[0];

  return (
    <div className="space-y-6">
      <ReportOverview
        scan={scan}
        top5Candidates={top5Candidates}
        transparencyReport={transparencyReport}
        primaryTab={primaryTab}
        exportShareParam={exportShareParam}
        compact={primaryTab === "opportunities" && ideaOpen}
        onPrimaryTabChange={(tab) => {
          if (tab === "register") setRegisterCategoryId(null);
          if (tab === "opportunities") setIdeaOpen(false);
          setPrimaryTab(tab);
        }}
      />

      <Step1FoundationTab
        primaryTab={primaryTab}
        scan={scan}
        transparencyReport={transparencyReport}
      />

      <OpportunitiesTab
        primaryTab={primaryTab}
        scan={scan}
        data={data}
        top5Candidates={top5Candidates}
        competitorAudits={competitorAudits}
        transparencyReport={transparencyReport}
        activeCandidate={activeCandidate}
        onOpenRegister={(categoryId) => {
          setRegisterCategoryId(categoryId);
          setPrimaryTab("register");
        }}
        ideaOpen={ideaOpen}
        onOpenIdea={(rank) => {
          setSelectedRank(rank);
          setDetailTab("pillars");
          setIdeaOpen(true);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onCloseIdea={() => setIdeaOpen(false)}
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
      />

      <CostMatrixTab
        primaryTab={primaryTab}
        mkt={mkt}
        top5Candidates={top5Candidates}
        transparencyReport={transparencyReport}
        onViewPlaybook={(rank) => {
          setSelectedRank(rank);
          setDetailTab("seo");
          setIdeaOpen(true);
          setPrimaryTab("opportunities");
        }}
      />

      {primaryTab === "register" && (
        <ProblemRegister
          scanId={scan.id}
          items={transparencyReport.part2ProblemRegister}
          categories={transparencyReport.categoryBreakdown}
          initialCategoryId={registerCategoryId ?? undefined}
          countryName={scan.countryName}
          onRefresh={loadReport}
        />
      )}

      <AuditLogTab
        primaryTab={primaryTab}
        auditSubTab={auditSubTab}
        transparencyReport={transparencyReport}
        onAuditSubTabChange={setAuditSubTab}
      />

      <ValidationKitDrawer
        drawerCandidate={drawerCandidate}
        activeValidationPage={activeValidationPage}
        mkt={mkt}
        onClose={() => {
          setDrawerCandidate(null);
          setActiveValidationPage(null);
        }}
        onInterviewUpdate={handleDrawerInterviewUpdate}
      />
    </div>
  );
}
