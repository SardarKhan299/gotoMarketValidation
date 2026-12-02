"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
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
import {
  type FeasibilityCandidatePayload,
} from "@/components/FeasibilityGatePanel";
import { ProblemRegister } from "@/components/workspace/problem-register/ProblemRegister";
import { Step1FoundationTab } from "./_components/Step1FoundationTab";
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
  PartialDataBanner,
  PermissionDeniedState,
} from "@/components/ui/StateViews";
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  Globe,
  Loader2,
  ShieldCheck,
  Target,
} from "lucide-react";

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
  const [detailTab, setDetailTab] = useState<CandidateDetailTab>("pillars");
  const [auditSubTab, setAuditSubTab] = useState<AuditSubTab>("breakdown");
  const [selectedTab1Category, setSelectedTab1Category] = useState<string | null>(null);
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
      {/* Header & Exports */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end">
        <div>
          <Link
            href="/scans"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/40"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to scans
          </Link>
          <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              {scan.countryName} ({scan.countryCode}) Market Report
            </h1>
            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
              {transparencyReport.part1Breakdown.totalItems} URLs
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={`/api/scans/${scan.id}?format=csv${exportShareParam}`}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white transition hover:bg-slate-800"
          >
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            <span>CSV ({transparencyReport.part1Breakdown.totalItems})</span>
          </a>
        </div>
      </div>

      {scan.status === "completed_with_errors" && (
        <PartialDataBanner
          message={
            scan.errorMessage ||
            "This scan completed with partial upstream provider errors; all verified findings were preserved."
          }
        />
      )}

      {/* 4 Key KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-xs text-slate-600">Top Opportunity</div>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="font-mono text-xl font-bold text-slate-900 tabular-nums">
              {top5Candidates[0]?.finalScore ?? 0}/100
            </span>
            <span className="text-xs font-semibold text-emerald-700">
              {top5Candidates[0]?.verdict}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-xs text-slate-600">
            Search CPC ({mkt.countryCode})
          </div>
          <div className="mt-1.5 font-mono text-xl font-bold text-slate-900 tabular-nums">
            {mkt.avgSearchCpc}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-xs text-slate-600">Mobile CPI (iOS / Android)</div>
          <div className="mt-1.5 font-mono text-base font-bold text-slate-900 tabular-nums">
            {mkt.avgIosCpi.replace(" / install", "")} · {mkt.avgAndroidCpi}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-xs text-slate-600">Monthly Launch Budget</div>
          <div className="mt-1.5 font-mono text-xl font-bold text-slate-900 tabular-nums">
            {mkt.recommendedMonthlyLaunchBudget}
          </div>
        </div>
      </div>

      {/* PHASE 1 EXIT REVIEW GATE GUARDRAILS (Master Sequence §2) */}
      {transparencyReport.phase1ExitGate && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs shadow-2xs">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono text-[11px] font-semibold ${
                transparencyReport.phase1ExitGate.passedAllGates
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  : "bg-amber-50 text-amber-800 border border-amber-200"
              }`}
            >
              {transparencyReport.phase1ExitGate.passedAllGates ? "PHASE 1 GATE: PASS" : "PHASE 1 GATE: REVIEW"}
            </span>
            <span className="font-semibold text-slate-800">
              Evidence Integrity &amp; Triangulation Checks
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            <span className={`rounded border px-2 py-0.5 ${transparencyReport.phase1ExitGate.passedVolume ? "border-emerald-200 bg-emerald-50/70 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"}`}>
              Items: {transparencyReport.phase1ExitGate.totalItems} (&gt;=50)
            </span>
            <span className={`rounded border px-2 py-0.5 ${transparencyReport.phase1ExitGate.passedClassAB ? "border-emerald-200 bg-emerald-50/70 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"}`}>
              Class A+B: {transparencyReport.phase1ExitGate.classABCombinedPct}% (&gt;50%)
            </span>
            <span className={`rounded border px-2 py-0.5 ${transparencyReport.phase1ExitGate.passedDomainCap ? "border-emerald-200 bg-emerald-50/70 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"}`}>
              Top Domain ({transparencyReport.phase1ExitGate.maxDomainHost}): {transparencyReport.phase1ExitGate.singleDomainMaxPct}% (&lt;35%)
            </span>
            <span className={`rounded border px-2 py-0.5 ${transparencyReport.phase1ExitGate.passedDuplicateCap ? "border-emerald-200 bg-emerald-50/70 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"}`}>
              Dupes: {transparencyReport.phase1ExitGate.duplicateRatePct}% (&lt;20%)
            </span>
            <span className={`rounded border px-2 py-0.5 ${transparencyReport.phase1ExitGate.passedClassECap ? "border-emerald-200 bg-emerald-50/70 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"}`}>
              Class E: {transparencyReport.phase1ExitGate.classEPct}% (&lt;=10%)
            </span>
            <span className={`rounded border px-2 py-0.5 ${transparencyReport.phase1ExitGate.passedThemeDiversity ? "border-emerald-200 bg-emerald-50/70 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"}`}>
              Themes: {transparencyReport.phase1ExitGate.distinctThemesCount} (&gt;=3)
            </span>
          </div>
        </div>
      )}

      {/* PRIMARY REPORT TABS (44px Touch Targets + ARIA) */}
      <div
        role="tablist"
        aria-label="Report sections"
        className="flex flex-wrap items-center gap-1 border-b border-slate-200"
      >
        <button
          type="button"
          role="tab"
          aria-selected={primaryTab === "opportunities"}
          onClick={() => setPrimaryTab("opportunities")}
          className={`inline-flex min-h-[44px] items-center gap-2 border-b-2 px-4 text-xs font-semibold transition ${
            primaryTab === "opportunities"
              ? "border-blue-700 text-blue-700"
              : "border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900"
          }`}
        >
          <Target className="h-4 w-4" aria-hidden="true" />
          <span>Top 5 Opportunities</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={primaryTab === "step1_foundation"}
          onClick={() => setPrimaryTab("step1_foundation")}
          className={`inline-flex min-h-[44px] items-center gap-2 border-b-2 px-4 text-xs font-semibold transition ${
            primaryTab === "step1_foundation"
              ? "border-blue-700 text-blue-700"
              : "border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900"
          }`}
        >
          <Globe className="h-4 w-4" aria-hidden="true" />
          <span>Step 1: Portals &amp; Macro</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={primaryTab === "cost_matrix"}
          onClick={() => setPrimaryTab("cost_matrix")}
          className={`inline-flex min-h-[44px] items-center gap-2 border-b-2 px-4 text-xs font-semibold transition ${
            primaryTab === "cost_matrix"
              ? "border-blue-700 text-blue-700"
              : "border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900"
          }`}
        >
          <BarChart3 className="h-4 w-4" aria-hidden="true" />
          <span>Cost & CPI Matrix</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={primaryTab === "register"}
          onClick={() => {
            setRegisterCategoryId(null);
            setPrimaryTab("register");
          }}
          className={`inline-flex min-h-[44px] items-center gap-2 border-b-2 px-4 text-xs font-semibold transition ${
            primaryTab === "register"
              ? "border-blue-700 text-blue-700"
              : "border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900"
          }`}
        >
          <Database className="h-4 w-4" aria-hidden="true" />
          <span>Problem Register</span>
          <span className="rounded-full bg-slate-200 px-2 py-0.5 font-mono text-[11px] text-slate-800">
            {transparencyReport.part2ProblemRegister.length}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={primaryTab === "audit_log"}
          onClick={() => setPrimaryTab("audit_log")}
          className={`inline-flex min-h-[44px] items-center gap-2 border-b-2 px-4 text-xs font-semibold transition ${
            primaryTab === "audit_log"
              ? "border-blue-700 text-blue-700"
              : "border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900"
          }`}
        >
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          <span>Transparency & Query Log</span>
        </button>
      </div>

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
        selectedTab1Category={selectedTab1Category}
        setSelectedTab1Category={setSelectedTab1Category}
        onOpenRegister={(categoryId) => {
          setRegisterCategoryId(categoryId);
          setPrimaryTab("register");
        }}
        setSelectedRank={setSelectedRank}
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
          setPrimaryTab("opportunities");
        }}
      />

      {primaryTab === "register" && (
        <ProblemRegister
          scanId={scan.id}
          items={transparencyReport.part2ProblemRegister}
          categories={transparencyReport.categoryBreakdown}
          initialCategoryId={registerCategoryId ?? undefined}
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
