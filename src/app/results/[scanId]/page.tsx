"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  setActiveAnalyticsSection,
  trackAppEvent,
} from "@/components/AnalyticsTracker";
import type {
  CompetitorAuditRow,
  ExecutionTrackerRow,
  ScanRow,
  Top5CandidateRow,
  ValidationPageRow,
} from "@/db/schema";
import { ExecutionPhase56Panel } from "@/components/ExecutionPhase56Panel";
import {
  FeasibilityGatePanel,
  type FeasibilityCandidatePayload,
} from "@/components/FeasibilityGatePanel";
import {
  ErrorState,
  PartialDataBanner,
  PermissionDeniedState,
} from "@/components/ui/StateViews";
import type { TransparencyAuditReport } from "@/lib/engine/auditReportBuilder";
import type { WhyChooseBreakdown } from "@/lib/engine/evaluateBatch";
import type { InterviewQuestionItem } from "@/lib/engine/pitchKitGenerator";
import { useI18n } from "@/lib/i18n/LanguageContext";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Database,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Globe,
  Link2,
  Loader2,
  Lock,
  Printer,
  Rocket,
  Search,
  ShieldCheck,
  Smartphone,
  Target,
  X,
  XCircle,
} from "lucide-react";

interface ScanReportResponse {
  scan: ScanRow;
  accessRole?: string;
  viaShare?: boolean;
  top5Candidates: Top5CandidateRow[];
  competitorAudits: CompetitorAuditRow[];
  validationPages: ValidationPageRow[];
  transparencyReport: TransparencyAuditReport;
}

type PrimaryReportTab =
  | "opportunities"
  | "step1_foundation"
  | "cost_matrix"
  | "register"
  | "audit_log";
type CandidateDetailTab =
  | "pillars"
  | "feasibility"
  | "seo"
  | "mobile_marketing"
  | "competitors"
  | "phase6";
type AuditSubTab = "breakdown" | "master_kpis" | "websites" | "queries" | "competitors";

const PAGE_SIZE = 20;

function VerdictBadge({ verdict, score }: { verdict: string; score: number }) {
  if (verdict === "Tier 1 Go") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-800">
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
        <span>
          {score}/100 · {verdict}
        </span>
      </span>
    );
  }
  if (verdict === "Tier 2 Hold") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-800">
        <AlertTriangle className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
        <span>
          {score}/100 · {verdict}
        </span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-rose-800">
      <XCircle className="h-3.5 w-3.5 text-rose-700" aria-hidden="true" />
      <span>
        {score}/100 · {verdict}
      </span>
    </span>
  );
}

export default function ScanResultsPage() {
  const params = useParams<{ scanId: string }>();
  const scanId = params?.scanId ?? "";
  const { t } = useI18n();

  const [data, setData] = useState<ScanReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isForbidden, setIsForbidden] = useState(false);
  const [shareTokenParam, setShareTokenParam] = useState<string | null>(null);
  const [quickShareUrl, setQuickShareUrl] = useState<string | null>(null);
  const [creatingShare, setCreatingShare] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  const [primaryTab, setPrimaryTab] = useState<PrimaryReportTab>("opportunities");
  const [selectedRank, setSelectedRank] = useState<number>(1);
  const [detailTab, setDetailTab] = useState<CandidateDetailTab>("pillars");
  const [auditSubTab, setAuditSubTab] = useState<AuditSubTab>("breakdown");

  const [searchQuery, setSearchQuery] = useState("");
  const [platformFilter, setPlatformFilter] = useState<string>("ALL");
  const [classFilter, setClassFilter] = useState<string>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [selectedTab1Category, setSelectedTab1Category] = useState<string | null>(null);
  const [showNativeExcerpt, setShowNativeExcerpt] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const [drawerCandidate, setDrawerCandidate] = useState<Top5CandidateRow | null>(null);
  const [activeValidationPage, setActiveValidationPage] =
    useState<ValidationPageRow | null>(null);
  const [generatingPitchId, setGeneratingPitchId] = useState<string | null>(null);
  const [pitchError, setPitchError] = useState<string | null>(null);
  const [copiedDm, setCopiedDm] = useState(false);
  const [trackersByCandidate, setTrackersByCandidate] = useState<
    Record<string, ExecutionTrackerRow>
  >({});
  const [feasibilityByCandidate, setFeasibilityByCandidate] = useState<
    Record<string, FeasibilityCandidatePayload>
  >({});
  const [classEText, setClassEText] = useState("");
  const [classEMsg, setClassEMsg] = useState<string | null>(null);
  const [addingClassE, setAddingClassE] = useState(false);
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

  const loadReport = React.useCallback(async () => {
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

  const filteredRegister = useMemo(() => {
    const items = data?.transparencyReport.part2ProblemRegister ?? [];
    return items.filter((item) => {
      if (platformFilter !== "ALL" && item.platform !== platformFilter) return false;
      if (classFilter !== "ALL" && item.evidenceClass !== classFilter) return false;
      if (categoryFilter !== "ALL" && item.categoryId !== categoryFilter) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        item.evidenceCode.toLowerCase().includes(q) ||
        item.categoryLabel.toLowerCase().includes(q) ||
        item.englishSummary.toLowerCase().includes(q) ||
        item.nativeExcerpt.toLowerCase().includes(q) ||
        item.domainHost.toLowerCase().includes(q) ||
        (item.themeSlug ?? "").toLowerCase().includes(q)
      );
    });
  }, [data, platformFilter, classFilter, categoryFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredRegister.length / PAGE_SIZE));
  const paginatedRegister = useMemo(() => {
    const safePage = Math.min(currentPage, totalPages);
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredRegister.slice(start, start + PAGE_SIZE);
  }, [filteredRegister, currentPage, totalPages]);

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
  const isReadOnlyViewer =
    Boolean(data.viaShare) || data.accessRole === "read_only_client";
  const canCreateShare =
    !data.viaShare && (data.accessRole === "owner" || data.accessRole === "admin");
  const exportShareParam = shareTokenParam
    ? `&share=${encodeURIComponent(shareTokenParam)}`
    : "";
  const mkt = transparencyReport.marketCostBenchmark;
  const reportMeta = transparencyReport.reportMetadata;
  const activeCandidate =
    top5Candidates.find((c) => c.rank === selectedRank) ?? top5Candidates[0];

  const handleQuickCreateShare = async () => {
    setCreatingShare(true);
    try {
      const res = await fetch(`/api/scans/${scan.id}/shares`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: `${scan.countryCode} client link`,
          expiresInDays: 14,
          role: "read_only_client",
        }),
      });
      const json = (await res.json()) as { share?: { shareUrl?: string } };
      if (res.ok && json.share?.shareUrl) {
        setQuickShareUrl(json.share.shareUrl);
        void navigator.clipboard?.writeText(json.share.shareUrl);
        setCopiedShare(true);
        setTimeout(() => setCopiedShare(false), 2500);
      }
    } finally {
      setCreatingShare(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Exports */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <Link
              href="/"
              className="inline-flex min-h-[36px] items-center gap-1 font-medium text-slate-700 hover:text-slate-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              {t.scansBreadcrumb}
            </Link>
            <span aria-hidden="true">/</span>
            <span className="font-mono text-slate-700">{scan.id}</span>
            <span aria-hidden="true">·</span>
            <span>{new Date(scan.createdAt).toLocaleDateString()}</span>
            {isReadOnlyViewer && (
              <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Read-only client view
              </span>
            )}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              {scan.countryName} ({scan.countryCode}) {t.marketReportSuffix}
            </h1>
            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
              {transparencyReport.part1Breakdown.totalItems} {t.urlsUnit}
            </span>
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2.5">
          {canCreateShare && (
            <button
              type="button"
              disabled={creatingShare}
              onClick={() => void handleQuickCreateShare()}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3.5 text-xs font-semibold text-blue-800 transition hover:bg-blue-100"
            >
              <Link2 className="h-4 w-4" aria-hidden="true" />
              <span>{copiedShare ? "Copied 14d share URL" : "Share client link"}</span>
            </button>
          )}
          <a
            href={`/api/scans/${scan.id}?format=markdown${exportShareParam}`}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 transition hover:bg-slate-50"
          >
            <FileText className="h-4 w-4 text-slate-600" aria-hidden="true" />
            <span>Markdown (.md)</span>
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 transition hover:bg-slate-50"
          >
            <Printer className="h-4 w-4 text-blue-700" aria-hidden="true" />
            <span>Print / PDF Dossier</span>
          </button>
          <a
            href={`/api/scans/${scan.id}?format=csv${exportShareParam}`}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white transition hover:bg-slate-800"
          >
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            <span>CSV ({transparencyReport.part1Breakdown.totalItems})</span>
          </a>
        </div>
      </div>

      {quickShareUrl && (
        <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50/70 px-4 py-2.5 text-xs text-blue-950">
          <span className="truncate font-mono text-[11px]">
            Active 14-day read-only link (manage/revoke under Workspace → Reports): {quickShareUrl}
          </span>
        </div>
      )}

      {scan.status === "completed_with_errors" && (
        <PartialDataBanner
          message={
            scan.errorMessage ||
            "This scan completed with partial upstream provider errors; all verified findings were preserved."
          }
        />
      )}

      {/* Report Provenance, Freshness & Methodology Metadata */}
      {reportMeta && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-[11px] text-slate-600">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono font-semibold text-slate-900">
              Report v{reportMeta.reportVersion}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono font-semibold text-slate-900">
              Scoring Rule v{reportMeta.scoringMethodologyVersion}
            </span>
            <span aria-hidden="true">·</span>
            <span>{reportMeta.dataFreshnessLabel}</span>
          </div>
          <div>
            Benchmarks:{" "}
            <strong className="font-medium text-slate-800">
              {reportMeta.benchmarkClassificationLabel}
            </strong>{" "}
            (Updated {mkt.provenance?.lastUpdated ?? "2026-11-01"})
          </div>
        </div>
      )}

      {/* 4 Key KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-xs text-slate-600">{t.topOpportunityKpi}</div>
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
            {t.searchCpcKpi} ({mkt.countryCode})
          </div>
          <div className="mt-1.5 font-mono text-xl font-bold text-slate-900 tabular-nums">
            {mkt.avgSearchCpc}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-xs text-slate-600">{t.mobileCpiKpi}</div>
          <div className="mt-1.5 font-mono text-base font-bold text-slate-900 tabular-nums">
            {mkt.avgIosCpi.replace(" / install", "")} · {mkt.avgAndroidCpi}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-xs text-slate-600">{t.monthlyLaunchKpi}</div>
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
          <span>{t.tabTop5}</span>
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
          <span>{t.tabCostMatrix}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={primaryTab === "register"}
          onClick={() => setPrimaryTab("register")}
          className={`inline-flex min-h-[44px] items-center gap-2 border-b-2 px-4 text-xs font-semibold transition ${
            primaryTab === "register"
              ? "border-blue-700 text-blue-700"
              : "border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900"
          }`}
        >
          <Database className="h-4 w-4" aria-hidden="true" />
          <span>{t.tabRegister}</span>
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
          <span>{t.tabAuditLog}</span>
        </button>
      </div>

      {/* =====================================================================
          STEP 1: COUNTRY MARKET INTELLIGENCE, PORTALS & MACRO CONTEXT (1M / 3M / 6M)
         ===================================================================== */}
      {primaryTab === "step1_foundation" && transparencyReport.step1Foundation && (
        <div role="tabpanel" className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {transparencyReport.step1Foundation.title}
                </h2>
                <p className="mt-0.5 text-xs text-slate-600">
                  100% live-discovered websites and date-windowed indicators for{" "}
                  <strong>{scan.countryName} ({scan.countryCode})</strong> — standardized framework across all Tier-1 &amp; Tier-2 markets.
                </p>
              </div>
              <span className="rounded border border-blue-200 bg-blue-50 px-2.5 py-1 font-mono text-[11px] font-semibold text-blue-800">
                Dynamic Live Discovery
              </span>
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-3">
              {transparencyReport.step1Foundation.portalGroups.map((group) => (
                <div
                  key={group.key}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 p-4"
                >
                  <div className="text-xs font-semibold text-slate-900">{group.title}</div>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-600">
                    {group.evidenceClassFocus}
                  </div>
                  <div className="mt-3 space-y-2.5">
                    {group.portals.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        No live portals matched in this category for this scan run.
                      </p>
                    ) : (
                      group.portals.map((portal) => (
                        <div
                          key={`${group.key}-${portal.domainHost}`}
                          className="rounded border border-slate-200 bg-white p-2.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <a
                              href={`https://${portal.domainHost}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-mono font-semibold text-blue-700 hover:underline"
                            >
                              <span className="max-w-[165px] truncate">{portal.domainHost}</span>
                              <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                            </a>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                              {portal.evidenceCount} hits
                            </span>
                          </div>
                          <div className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-600">
                            {portal.sampleHeadline}
                          </div>
                          {portal.url && (
                            <a
                              href={portal.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-1.5 inline-flex items-center gap-1 font-mono text-[10px] font-medium text-slate-500 hover:text-blue-700 hover:underline"
                            >
                              <span>Source data link</span>
                              <ExternalLink className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                            </a>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="border-b border-slate-100 pb-3">
              <h3 className="text-sm font-semibold text-slate-900">
                Macro Context Tracked ({scan.countryName} · Past 1 Month / 3 Months / 6 Months)
              </h3>
              <p className="mt-0.5 text-xs text-slate-600">
                Identical 3-horizon diagnostic framework executed dynamically via live search for the selected country.
              </p>
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-3">
              {transparencyReport.step1Foundation.macroHorizons.map((horizon) => (
                <div
                  key={horizon.key}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 p-4"
                >
                  <span className="inline-block rounded border border-slate-300 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-800">
                    {horizon.timeframeLabel}
                  </span>
                  <div className="mt-2 text-xs font-semibold text-slate-900">
                    {horizon.focusTitle}
                  </div>
                  <div className="mt-3 space-y-2">
                    {horizon.signals.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        Run a fresh live scan to harvest date-windowed macro headlines for this horizon.
                      </p>
                    ) : (
                      horizon.signals.map((sig) => (
                        <div
                          key={`${horizon.key}-${sig.evidenceCode}`}
                          className="rounded border border-slate-200 bg-white p-2.5 text-[11px]"
                        >
                          <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-slate-500">
                            <span>{sig.evidenceCode}</span>
                            <span>{sig.publishedDate}</span>
                          </div>
                          <div className="mt-1 font-medium leading-snug text-slate-800">
                            {sig.headline}
                          </div>
                          <a
                            href={sig.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1.5 inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-blue-700 hover:underline"
                          >
                            <span>{sig.domainHost}</span>
                            <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                          </a>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Websites Searched For & Websites Reached That Contained Data */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Websites Searched For ({transparencyReport.step1Foundation.websitesSearched?.length ?? 0} Live Sources)
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Every public search engine, app store &amp; official API queried live for {scan.countryName}.
                  </p>
                </div>
                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                  {transparencyReport.part3ExecutedQueries.length} queries
                </span>
              </div>
              <div className="mt-3 max-h-[380px] divide-y divide-slate-100 overflow-y-auto pr-1">
                {(transparencyReport.step1Foundation.websitesSearched ?? []).map((ws) => (
                  <div key={ws.targetDomain} className="py-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <a
                        href={`https://${ws.targetDomain}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono font-semibold text-blue-700 hover:underline"
                      >
                        <span>{ws.targetDomain}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                      </a>
                      <span className="font-mono text-[11px] text-slate-700">
                        {ws.queriesExecuted} queries · {ws.totalResults} hits
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-600">
                      Classes: {ws.classes.join(", ")} · {ws.platforms.join(", ")}
                    </div>
                    {ws.sampleEndpoints[0] && (
                      <a
                        href={ws.sampleEndpoints[0]}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 flex items-center gap-1 truncate font-mono text-[10px] text-slate-500 hover:text-blue-700 hover:underline"
                      >
                        <span className="truncate">{ws.sampleEndpoints[0]}</span>
                        <ExternalLink className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Websites Reached Containing Data ({transparencyReport.part4DiscoveryWebsites.length} Domains)
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-600">
                    All destination websites reached by live search from which evidence items were extracted.
                  </p>
                </div>
                <span className="rounded bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-800 border border-emerald-200">
                  {transparencyReport.part1Breakdown.totalItems} items
                </span>
              </div>
              <div className="mt-3 max-h-[380px] divide-y divide-slate-100 overflow-y-auto pr-1">
                {transparencyReport.part4DiscoveryWebsites.map((site) => (
                  <div key={site.domainHost} className="py-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <a
                        href={`https://${site.domainHost}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono font-semibold text-blue-700 hover:underline"
                      >
                        <span>{site.domainHost}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                      </a>
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-800">
                        {site.itemCount} URLs
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-600">
                      Classes: {site.classes.join(", ")} · {site.platforms.join(", ")}
                    </div>
                    {site.sampleUrls[0] && (
                      <a
                        href={site.sampleUrls[0]}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 flex items-center gap-1 truncate font-mono text-[10px] text-slate-500 hover:text-blue-700 hover:underline"
                      >
                        <span className="truncate">{site.sampleUrls[0]}</span>
                        <ExternalLink className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 1: TOP 5 OPPORTUNITIES & CATEGORIZED PROBLEMS FOUND
         ===================================================================== */}
      {primaryTab === "opportunities" && activeCandidate && (
        <div role="tabpanel" className="space-y-6">
          {/* Discovered Problem Categories Bar (Interactive on First Tab) */}
          {transparencyReport.categoryBreakdown && transparencyReport.categoryBreakdown.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                    Discovered Problem Categories ({transparencyReport.categoryBreakdown.length} Categories ·{" "}
                    {transparencyReport.part1Breakdown.totalItems} Live Problems)
                  </h2>
                  <p className="mt-0.5 text-[11px] text-slate-600">
                    Click any category to inspect verified real problems and source URLs discovered for {scan.countryName}.
                  </p>
                </div>
                {selectedTab1Category && (
                  <button
                    type="button"
                    onClick={() => setSelectedTab1Category(null)}
                    className="inline-flex min-h-[32px] items-center rounded-md border border-slate-300 bg-slate-50 px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    Hide Category Preview
                  </button>
                )}
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {transparencyReport.categoryBreakdown.map((cat) => {
                  const activeCat = selectedTab1Category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      aria-pressed={activeCat}
                      onClick={() =>
                        setSelectedTab1Category((prev) => (prev === cat.id ? null : cat.id))
                      }
                      className={`inline-flex min-h-[36px] items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                        activeCat
                          ? "border-blue-700 bg-blue-700 text-white shadow-2xs"
                          : `${cat.badgeClass} hover:opacity-90`
                      }`}
                    >
                      <span>{cat.label}</span>
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                          activeCat ? "bg-blue-600 text-white" : "bg-white/80 text-slate-900"
                        }`}
                      >
                        {cat.count} ({cat.percentage}%)
                      </span>
                    </button>
                  );
                })}
              </div>

              {selectedTab1Category &&
                (() => {
                  const catObj = transparencyReport.categoryBreakdown.find(
                    (c) => c.id === selectedTab1Category
                  );
                  if (!catObj) return null;
                  return (
                    <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${catObj.badgeClass}`}
                            >
                              {catObj.label}
                            </span>
                            <span className="font-mono text-[11px] font-semibold text-slate-700">
                              {catObj.count} real problems · {catObj.verifiedUrlCount} verified URLs
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-600">{catObj.description}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setCategoryFilter(catObj.id);
                            setCurrentPage(1);
                            setPrimaryTab("register");
                          }}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-blue-700 hover:bg-slate-50"
                        >
                          <span>View all {catObj.count} in Register</span>
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="mt-3 grid gap-2.5 md:grid-cols-2">
                        {catObj.sampleProblems.map((prob) => (
                          <div
                            key={prob.evidenceCode}
                            className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-3 text-xs"
                          >
                            <div>
                              <div className="flex flex-wrap items-center justify-between gap-1.5 font-mono text-[10px]">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-bold text-slate-900">{prob.evidenceCode}</span>
                                  <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-slate-700">
                                    Class {prob.evidenceClass}
                                  </span>
                                  <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-slate-700">
                                    {prob.platform}
                                  </span>
                                </div>
                                <span className="text-slate-500">{prob.publishedDate}</span>
                              </div>
                              <p className="mt-1.5 leading-relaxed text-slate-800 line-clamp-3">
                                {prob.englishSummary}
                              </p>
                            </div>
                            <div className="mt-2 border-t border-slate-100 pt-2">
                              <a
                                href={prob.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-blue-700 hover:underline"
                              >
                                <span className="truncate max-w-[260px]">{prob.domainHost}</span>
                                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                              </a>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left 4 Cols: Opportunity List */}
            <div className="space-y-2.5 lg:col-span-4">
              <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                Ranked Opportunities (1–5)
              </div>
              {top5Candidates.map((cand) => {
                const isSelected = cand.rank === activeCandidate.rank;
                const econ = transparencyReport.top5MarketingEconomics?.[cand.id];
                const catMap = transparencyReport.top5CandidateCategories?.[cand.id];
                return (
                  <button
                    key={cand.id}
                    type="button"
                    aria-current={isSelected ? "true" : undefined}
                    onClick={() => setSelectedRank(cand.rank)}
                    className={`min-h-[88px] w-full rounded-xl border p-4 text-left transition ${
                      isSelected
                        ? "border-blue-700 bg-white shadow-sm ring-1 ring-blue-700"
                        : "border-slate-200 bg-white/80 hover:border-slate-300 hover:bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex h-6 w-6 items-center justify-center rounded font-mono text-xs font-bold ${
                            isSelected
                              ? "bg-blue-700 text-white"
                              : "bg-slate-100 text-slate-800"
                          }`}
                        >
                          #{cand.rank}
                        </span>
                        <VerdictBadge verdict={cand.verdict} score={cand.finalScore} />
                      </div>
                      {econ && (
                        <span className="font-mono text-[11px] font-semibold text-slate-700">
                          {econ.targetMonthlyArpu}
                        </span>
                      )}
                    </div>
                    {catMap && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${catMap.categoryBadgeClass}`}
                        >
                          {catMap.categoryLabel}
                        </span>
                        <span className="font-mono text-[10px] text-slate-500">
                          {catMap.matchedProblemsCount} problems
                        </span>
                      </div>
                    )}
                    <div className="mt-2 text-xs font-semibold leading-snug text-slate-900">
                      {cand.problemTitle}
                    </div>
                    {econ && (
                      <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2 font-mono text-[11px] text-slate-600">
                        <span>CAC {econ.blendedCac}</span>
                        <span aria-hidden="true">·</span>
                        <span>LTV:CAC {econ.ltvToCacRatio}:1</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          iOS {econ.mobileAppInstallEconomics.iosCpi.replace(" / install", "")}
                        </span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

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
                            <VerdictBadge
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
                            <span>{t.pilotPageBtn}</span>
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
                              <span>{t.preparingBtn}</span>
                            </>
                          ) : (
                            <>
                              <Rocket className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{t.validatePitchBtn}</span>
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
                        {t.subTabPillars}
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
                        {t.subTabSeo} ({econ?.keywords.length ?? 3})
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
                        {t.subTabMobile}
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
                        {t.subTabCompetitors} ({candidateAudits.length})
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
                            <div className="font-semibold text-slate-900">{t.pillar1}</div>
                            <p className="mt-1.5 leading-relaxed text-slate-700">
                              {activeCandidate.persona}
                            </p>
                          </div>
                          <div className="rounded-lg border border-slate-200 p-4">
                            <div className="font-semibold text-slate-900">{t.pillar2}</div>
                            <p className="mt-1.5 leading-relaxed text-slate-700">
                              {activeCandidate.problemScenario}
                            </p>
                          </div>
                          <div className="rounded-lg border border-slate-200 p-4">
                            <div className="font-semibold text-slate-900">{t.pillar3}</div>
                            <p className="mt-1.5 leading-relaxed text-slate-700">
                              {activeCandidate.currentAlternatives}
                            </p>
                          </div>
                          <div className="rounded-lg border border-blue-700/30 bg-blue-50/40 p-4">
                            <div className="font-semibold text-slate-900">{t.pillar4}</div>
                            <p className="mt-1.5 leading-relaxed text-slate-800">
                              {activeCandidate.valueProposition}
                            </p>
                          </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5">
                            <div className="font-semibold text-slate-900">{t.forcingEvent}</div>
                            <p className="mt-1 leading-relaxed text-slate-700">
                              {whyChoose.forcingEvent}
                            </p>
                          </div>
                          <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5">
                            <div className="font-semibold text-slate-900">{t.financialStakes}</div>
                            <p className="mt-1 leading-relaxed text-slate-700">
                              {whyChoose.financialStakes}
                            </p>
                          </div>
                          <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5">
                            <div className="font-semibold text-slate-900">{t.provenSpend}</div>
                            <p className="mt-1 leading-relaxed text-slate-700">
                              {whyChoose.provenSpend}
                            </p>
                          </div>
                          <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5">
                            <div className="font-semibold text-slate-900">{t.zeroCacChannel}</div>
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
                                onClick={() => {
                                  setCategoryFilter(candCategoryMap.categoryId);
                                  setCurrentPage(1);
                                  setPrimaryTab("register");
                                }}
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
                        scanId={scan.id}
                        candidateId={activeCandidate.id}
                        initialData={feasibilityByCandidate[activeCandidate.id] ?? null}
                        readOnly={
                          Boolean(data.viaShare) || data.accessRole === "read_only_client"
                        }
                        onUpdated={(next) =>
                          setFeasibilityByCandidate((prev) => ({
                            ...prev,
                            [next.candidateId]: next,
                          }))
                        }
                      />
                    )}

                    {/* SUB-TAB 5: PHASE 5–6 SMOKE TEST & MVP BENCHMARKS */}
                    {detailTab === "phase6" && (
                      <ExecutionPhase56Panel
                        scanId={scan.id}
                        candidateId={activeCandidate.id}
                        currencySymbol={mkt.currencySymbol}
                        isMobilePrimary={!platforms.includes("Web / SaaS")}
                        recommendedBudgetLabel={
                          econ?.gate2PaidTestSprintCost ?? mkt.minGate2ValidationSprintCost
                        }
                        savedTracker={trackersByCandidate[activeCandidate.id] ?? null}
                        onSaved={(saved) =>
                          setTrackersByCandidate((prev) => ({
                            ...prev,
                            [saved.candidateId]: saved,
                          }))
                        }
                      />
                    )}
                  </div>
                </div>
              );
            })()}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 2: MARKET, SEO & MOBILE CPI COST MATRIX
         ===================================================================== */}
      {primaryTab === "cost_matrix" && (
        <div role="tabpanel" className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs">
            <div className="flex flex-col justify-between gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  {mkt.countryName} ({mkt.countryCode}) Market Baseline
                </h2>
                <p className="text-xs text-slate-600">{mkt.marketCompetitivenessIndex}</p>
              </div>
              <span className="font-mono text-xs font-semibold text-slate-900">
                Setup: {mkt.localizationAndComplianceSetupCost}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                <div className="text-[11px] text-slate-600">Search CPC</div>
                <div className="mt-1 font-mono text-sm font-bold text-slate-900">
                  {mkt.avgSearchCpc}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                <div className="text-[11px] text-slate-600">iOS CPI</div>
                <div className="mt-1 font-mono text-sm font-bold text-slate-900">
                  {mkt.avgIosCpi}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                <div className="text-[11px] text-slate-600">Android CPI</div>
                <div className="mt-1 font-mono text-sm font-bold text-slate-900">
                  {mkt.avgAndroidCpi}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                <div className="text-[11px] text-slate-600">1,000 Installs</div>
                <div className="mt-1 font-mono text-xs font-bold text-slate-900">
                  {mkt.costPer1000MobileInstalls}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                <div className="text-[11px] text-slate-600">Test Sprint</div>
                <div className="mt-1 font-mono text-sm font-bold text-emerald-700">
                  {mkt.minGate2ValidationSprintCost}
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white shadow-2xs">
            <div className="border-b border-slate-200 px-6 py-4">
              <h3 className="text-sm font-semibold text-slate-900">
                Top 5 Products — SEO, Mobile CPI &amp; Marketing Budget Comparison
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-3 py-3">ARPU / LTV</th>
                    <th className="px-3 py-3">Blended CAC</th>
                    <th className="px-3 py-3">LTV:CAC</th>
                    <th className="px-3 py-3">iOS / Android CPI</th>
                    <th className="px-3 py-3">1,000 Installs</th>
                    <th className="px-3 py-3">SEO / Mo</th>
                    <th className="px-3 py-3">Budget / Mo</th>
                    <th className="px-4 py-3 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {top5Candidates.map((cand) => {
                    const econ = transparencyReport.top5MarketingEconomics?.[cand.id];
                    if (!econ) return null;
                    return (
                      <tr key={cand.id} className="hover:bg-slate-50">
                        <td className="max-w-xs px-4 py-3">
                          <div className="font-semibold text-slate-900">
                            #{cand.rank} {cand.problemTitle}
                          </div>
                        </td>
                        <td className="px-3 py-3 font-mono text-slate-800 tabular-nums">
                          <div className="font-semibold">{econ.targetMonthlyArpu}</div>
                          <div className="text-[11px] text-slate-600">
                            LTV {econ.estimated24MonthLtv}
                          </div>
                        </td>
                        <td className="px-3 py-3 font-mono text-slate-800 tabular-nums">
                          {econ.blendedCac}
                        </td>
                        <td className="px-3 py-3 font-mono font-bold text-emerald-700 tabular-nums">
                          {econ.ltvToCacRatio}:1
                        </td>
                        <td className="px-3 py-3 font-mono text-slate-800 tabular-nums">
                          <div>{econ.mobileAppInstallEconomics.iosCpi.replace(" / install", "")}</div>
                          <div className="text-[11px] text-slate-600">
                            {econ.mobileAppInstallEconomics.androidCpi.replace(" / install", "")}
                          </div>
                        </td>
                        <td className="px-3 py-3 font-mono text-[11px] text-slate-700">
                          {econ.mobileAppInstallEconomics.budgetFor1000BlendedInstalls.split(" (")[0]}
                        </td>
                        <td className="px-3 py-3 font-mono font-semibold text-slate-900 tabular-nums">
                          {econ.totalKeywordSeoMonthlyCost}
                        </td>
                        <td className="px-3 py-3 font-mono font-bold text-slate-900 tabular-nums">
                          {econ.recommendedMonthlyMarketingBudget}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedRank(cand.rank);
                              setDetailTab("seo");
                              setPrimaryTab("opportunities");
                            }}
                            className="inline-flex min-h-[44px] items-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                          >
                            View Playbook
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 3: PROBLEM REGISTER (PAGINATED 20/PAGE)
         ===================================================================== */}
      {primaryTab === "register" && (
        <div role="tabpanel" className="rounded-xl border border-slate-200 bg-white shadow-2xs">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-200 px-6 py-4 lg:flex-row lg:items-center">
            <h2 className="text-sm font-semibold text-slate-900">
              Verified Problems ({filteredRegister.length} of{" "}
              {transparencyReport.part2ProblemRegister.length})
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-3.5 h-3.5 w-3.5 text-slate-500"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  aria-label="Search problem register"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Search code, domain, keyword..."
                  className="min-h-[44px] rounded-lg border border-slate-300 bg-white pl-8 pr-3 text-xs text-slate-900 focus:border-blue-700 focus:outline-none"
                />
              </div>

              <select
                aria-label="Filter by platform"
                value={platformFilter}
                onChange={(e) => {
                  setPlatformFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-800"
              >
                <option value="ALL">All Platforms</option>
                <option value="Web / SaaS">Web / SaaS</option>
                <option value="iOS">iOS</option>
                <option value="Android">Android</option>
              </select>

              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-800"
              >
                <option value="ALL">All Categories</option>
                {(transparencyReport.categoryBreakdown ?? []).map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label} ({cat.count})
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by evidence class"
                value={classFilter}
                onChange={(e) => {
                  setClassFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-800"
              >
                <option value="ALL">All Classes</option>
                <option value="A">Class A (Pain)</option>
                <option value="B">Class B (Regulator)</option>
                <option value="C">Class C (Stats)</option>
                <option value="D">Class D (Competitor)</option>
                <option value="E">Class E (Hypothesis &lt;=10%)</option>
              </select>

              <button
                type="button"
                onClick={() => setShowNativeExcerpt((prev) => !prev)}
                className="min-h-[44px] rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                {showNativeExcerpt ? "Hide Native" : "Show Native"}
              </button>
            </div>
          </div>

          {/* Class E Internal Hypothesis Input (Capped <= 10%) */}
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50/70 px-6 py-3 text-xs">
            <input
              type="text"
              value={classEText}
              onChange={(e) => setClassEText(e.target.value)}
              placeholder="Log Class E internal product hypothesis (<= 10% cap, zero validation weight)..."
              className="min-h-[38px] flex-1 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-500"
            />
            <button
              type="button"
              disabled={addingClassE || classEText.trim().length < 10}
              onClick={async () => {
                setAddingClassE(true);
                setClassEMsg(null);
                try {
                  const res = await fetch(`/api/scans/${scan.id}/class-e`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ excerpt: classEText.trim() }),
                  });
                  const json = (await res.json()) as { error?: string };
                  if (!res.ok) {
                    setClassEMsg(json.error || "Failed to log Class E item");
                    return;
                  }
                  setClassEText("");
                  setClassEMsg("Class E hypothesis logged; reloading register...");
                  const refresh = await fetch(`/api/scans/${scan.id}`);
                  if (refresh.ok) {
                    setData((await refresh.json()) as ScanReportResponse);
                  }
                } finally {
                  setAddingClassE(false);
                }
              }}
              className="min-h-[38px] shrink-0 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {addingClassE ? "Logging..." : "+ Log Class E Hypothesis"}
            </button>
            {classEMsg && <span className="font-mono text-[11px] text-slate-700">{classEMsg}</span>}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-3 py-3">Category &amp; Concept / Persona</th>
                  <th className="px-3 py-3">Platform</th>
                  <th className="px-3 py-3">Class</th>
                  <th className="px-4 py-3">Summary, Workaround &amp; Business Idea</th>
                  <th className="px-4 py-3 text-right">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedRegister.map((item) => (
                  <tr key={item.evidenceCode} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold text-slate-900">
                      {item.evidenceCode}
                    </td>
                    <td className="max-w-[220px] px-3 py-3 text-[11px]">
                      <span
                        className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-semibold ${item.categoryBadgeClass}`}
                      >
                        {item.categoryShortLabel}
                      </span>
                      <div className="mt-1 font-mono font-semibold text-blue-800 truncate">{item.conceptId}</div>
                      <div className="mt-0.5 text-slate-600 line-clamp-2">{item.persona}</div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-slate-700">
                      {item.platform}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] text-slate-800">
                        Class {item.evidenceClass}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-slate-900">{item.englishSummary}</div>
                      <div className="mt-1 text-[11px] text-slate-600">
                        <strong>Workaround:</strong> {item.impactWorkaround} · <strong>Idea:</strong> {item.businessIdea}
                      </div>
                      {showNativeExcerpt && (
                        <div className="mt-1 text-[11px] text-slate-600">
                          Native: {item.nativeExcerpt}
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-[11px]">
                      <a
                        href={item.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline"
                      >
                        <span>{item.domainHost}</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t border-slate-200 px-6 py-3 text-xs text-slate-700">
            <div>
              {filteredRegister.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1}–
              {Math.min(currentPage * PAGE_SIZE, filteredRegister.length)} of{" "}
              {filteredRegister.length}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                Prev
              </button>
              <span className="font-mono text-xs">
                {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 4: 5-PART TRANSPARENCY & QUERY LOG
         ===================================================================== */}
      {primaryTab === "audit_log" && (
        <div role="tabpanel" className="rounded-xl border border-slate-200 bg-white shadow-2xs">
          <div className="border-b border-slate-200 px-6 pt-4">
            <h2 className="text-sm font-semibold text-slate-900">
              End-of-Report Transparency Audit
            </h2>
            <div role="tablist" aria-label="Audit sections" className="mt-3 flex flex-wrap gap-5 text-xs">
              <button
                type="button"
                role="tab"
                aria-selected={auditSubTab === "breakdown"}
                onClick={() => setAuditSubTab("breakdown")}
                className={`min-h-[44px] border-b-2 font-semibold transition ${
                  auditSubTab === "breakdown"
                    ? "border-blue-700 text-blue-700"
                    : "border-transparent text-slate-600 hover:text-slate-900"
                }`}
              >
                1. Class &amp; Platform
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={auditSubTab === "websites"}
                onClick={() => setAuditSubTab("websites")}
                className={`min-h-[44px] border-b-2 font-semibold transition ${
                  auditSubTab === "websites"
                    ? "border-blue-700 text-blue-700"
                    : "border-transparent text-slate-600 hover:text-slate-900"
                }`}
              >
                2. Websites ({transparencyReport.part4DiscoveryWebsites.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={auditSubTab === "queries"}
                onClick={() => setAuditSubTab("queries")}
                className={`min-h-[44px] border-b-2 font-semibold transition ${
                  auditSubTab === "queries"
                    ? "border-blue-700 text-blue-700"
                    : "border-transparent text-slate-600 hover:text-slate-900"
                }`}
              >
                3. Queries ({transparencyReport.part3ExecutedQueries.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={auditSubTab === "competitors"}
                onClick={() => setAuditSubTab("competitors")}
                className={`min-h-[44px] border-b-2 font-semibold transition ${
                  auditSubTab === "competitors"
                    ? "border-blue-700 text-blue-700"
                    : "border-transparent text-slate-600 hover:text-slate-900"
                }`}
              >
                4. Competitor URLs ({transparencyReport.part5CompetitiveIntelligence.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={auditSubTab === "master_kpis"}
                onClick={() => setAuditSubTab("master_kpis")}
                className={`min-h-[44px] border-b-2 font-semibold transition ${
                  auditSubTab === "master_kpis"
                    ? "border-blue-700 text-blue-700"
                    : "border-transparent text-slate-600 hover:text-slate-900"
                }`}
              >
                5. Master KPI Scorecard
              </button>
            </div>
          </div>

          <div role="tabpanel" className="p-6 text-xs">
            {auditSubTab === "breakdown" && (
              <div className="space-y-6">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  {transparencyReport.part1Breakdown.byClass.map((cls) => (
                    <div
                      key={cls.evidenceClass}
                      className="rounded-lg border border-slate-200 p-4"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-slate-900">
                          Class {cls.evidenceClass}
                        </span>
                        <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                          {cls.count} ({cls.percentage}%)
                        </span>
                      </div>
                      <p className="mt-1.5 text-slate-600">{cls.label}</p>
                    </div>
                  ))}
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  {transparencyReport.part1Breakdown.byPlatform.map((plat) => (
                    <div
                      key={plat.platform}
                      className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3"
                    >
                      <span className="font-semibold text-slate-900">{plat.platform}</span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {plat.count} ({plat.percentage}%)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {auditSubTab === "websites" && (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {transparencyReport.part4DiscoveryWebsites.map((site) => (
                  <div
                    key={site.domainHost}
                    className="rounded-lg border border-slate-200 p-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-semibold text-slate-900">
                        {site.domainHost}
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-800">
                        {site.itemCount} URLs
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-600">
                      Classes: {site.classes.join(", ")} · {site.platforms.join(", ")}
                    </div>
                    <div className="mt-2 space-y-1">
                      {site.sampleUrls.map((u) => (
                        <a
                          key={u}
                          href={u}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1 truncate font-mono text-[11px] text-blue-700 hover:underline"
                        >
                          <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span className="truncate">{u}</span>
                        </a>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {auditSubTab === "queries" && (
              <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                {transparencyReport.part3ExecutedQueries.map((q, idx) => (
                  <div
                    key={q.id}
                    className="flex flex-col justify-between gap-2 px-4 py-2.5 font-mono text-[11px] sm:flex-row sm:items-center"
                  >
                    <div className="space-x-2">
                      <span className="text-slate-600">#{idx + 1}</span>
                      <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] text-slate-800">
                        Class {q.evidenceClass} · {q.platform}
                      </span>
                      <span className="text-slate-900">{q.queryOrEndpoint}</span>
                    </div>
                    <div className="shrink-0 text-slate-600">
                      {q.resultsCount} results
                    </div>
                  </div>
                ))}
              </div>
            )}

            {auditSubTab === "competitors" && (
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
                    <tr>
                      <th className="px-3.5 py-2.5">Rank</th>
                      <th className="px-3.5 py-2.5">Incumbent</th>
                      <th className="px-3.5 py-2.5">Platform</th>
                      <th className="px-3.5 py-2.5">Pricing</th>
                      <th className="px-3.5 py-2.5">Verified Weakness</th>
                      <th className="px-3.5 py-2.5">URLs</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {transparencyReport.part5CompetitiveIntelligence.map((comp, idx) => (
                      <tr key={`${comp.incumbentName}-${idx}`}>
                        <td className="px-3.5 py-2.5 font-mono font-semibold text-slate-900">
                          #{comp.candidateRank}
                        </td>
                        <td className="px-3.5 py-2.5 font-semibold text-slate-900">
                          {comp.incumbentName}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-700">{comp.platform}</td>
                        <td className="px-3.5 py-2.5 font-mono text-[11px] text-slate-700">
                          {comp.pricingModel}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-700">
                          {comp.verifiedWeakness}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-2.5">
                          <a
                            href={comp.competitorUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="mr-3 inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
                          >
                            Pricing <ExternalLink className="h-3 w-3" aria-hidden="true" />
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
            )}

            {auditSubTab === "master_kpis" && transparencyReport.masterKpiTable && (
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Phase / Milestone</th>
                      <th className="px-3 py-3">Key Metric / KPI</th>
                      <th className="px-3 py-3">Target Threshold</th>
                      <th className="px-3 py-3">Observed</th>
                      <th className="px-4 py-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {transparencyReport.masterKpiTable.map((row) => (
                      <tr key={row.phase} className="hover:bg-slate-50">
                        <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-900">
                          {row.phase}
                        </td>
                        <td className="px-3 py-3 text-slate-800">{row.metric}</td>
                        <td className="px-3 py-3 text-slate-600">{row.threshold}</td>
                        <td className="px-3 py-3 font-mono text-[11px] text-slate-800">
                          {row.observedValue}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <span
                            className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                              row.passed === true
                                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                : row.passed === false
                                  ? "border-rose-200 bg-rose-50 text-rose-800"
                                  : "border-slate-200 bg-slate-50 text-slate-700"
                            }`}
                          >
                            {row.passed === true
                              ? "PASS"
                              : row.passed === false
                                ? "REVIEW"
                                : "TRACKED"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PITCH KIT & VALIDATION SLIDE-OVER DRAWER */}
      {drawerCandidate && activeValidationPage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Validation & Pitch Kit"
          onClick={() => {
            setDrawerCandidate(null);
            setActiveValidationPage(null);
          }}
          className="no-print fixed inset-0 z-50 flex items-center justify-end bg-slate-950/40 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-xl flex-col overflow-y-auto border-l border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  Validation Kit · Rank #{drawerCandidate.rank}
                </span>
                <h3 className="mt-0.5 text-base font-semibold text-slate-900">
                  {drawerCandidate.problemTitle}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close validation drawer"
                onClick={() => {
                  setDrawerCandidate(null);
                  setActiveValidationPage(null);
                }}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 space-y-5 text-xs">
              <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center">
                <div>
                  <div className="font-semibold text-slate-900">
                    Hosted Gate 2 Pilot Page
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-600">
                    5-question calculator &amp; refundable {mkt.currencySymbol}
                    {(activeValidationPage.depositCents / 100).toFixed(2)} deposit.
                  </p>
                </div>
                <Link
                  href={`/v/${activeValidationPage.slug}`}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <span>Open Pilot Page</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-lg border border-slate-200 p-3">
                  <div className="text-[11px] text-slate-600">Gate 1 Pain</div>
                  <div className="mt-1 font-mono text-sm font-bold text-slate-900">
                    {activeValidationPage.interviewsTotal > 0
                      ? Math.round(
                          (activeValidationPage.interviewsConfirmed /
                            activeValidationPage.interviewsTotal) *
                            100
                        )
                      : 0}
                    % ({activeValidationPage.interviewsConfirmed}/{activeValidationPage.interviewsTotal})
                  </div>
                  <div className="mt-1.5 flex gap-1.5 text-[10px]">
                    <button
                      type="button"
                      onClick={() => handleDrawerInterviewUpdate("record_interview_confirmed")}
                      className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-semibold text-emerald-800 hover:bg-emerald-100"
                    >
                      + Pain
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDrawerInterviewUpdate("record_interview_rejected")}
                      className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      + No
                    </button>
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 p-3">
                  <div className="text-[11px] text-slate-600">Gate 2 Conv</div>
                  <div className="mt-1 font-mono text-sm font-bold text-slate-900">
                    {activeValidationPage.visitorsCount > 0
                      ? (
                          (activeValidationPage.signupsCount /
                            activeValidationPage.visitorsCount) *
                          100
                        ).toFixed(1)
                      : "0.0"}
                    %
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 p-3">
                  <div className="text-[11px] text-slate-600">Deposits</div>
                  <div className="mt-1 font-mono text-sm font-bold text-emerald-700">
                    {activeValidationPage.depositsCount} ({mkt.currencySymbol}
                    {(
                      (activeValidationPage.depositsCount *
                        activeValidationPage.depositCents) /
                      100
                    ).toFixed(0)}
                    )
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 p-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-semibold text-slate-900">
                    Outreach DM ({activeValidationPage.locale})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(activeValidationPage.outreachDm);
                      setCopiedDm(true);
                      setTimeout(() => setCopiedDm(false), 2000);
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded border border-slate-300 px-2.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    {copiedDm ? "Copied" : "Copy"}
                  </button>
                </div>
                <p className="rounded bg-slate-50 p-3 leading-relaxed text-slate-800">
                  {activeValidationPage.outreachDm}
                </p>
              </div>

              <div className="space-y-2.5">
                <div className="font-semibold text-slate-900">
                  15-Minute Discovery Interview Script
                </div>
                {(() => {
                  let script: InterviewQuestionItem[] = [];
                  try {
                    script = JSON.parse(activeValidationPage.interviewScriptJson);
                  } catch {
                    script = [];
                  }
                  return script.map((step) => (
                    <div
                      key={step.minuteMark}
                      className="rounded-lg border border-slate-200 p-3.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-900">{step.phase}</span>
                        <span className="font-mono text-[10px] text-slate-600">
                          {step.minuteMark}
                        </span>
                      </div>
                      <p className="mt-1.5 text-slate-800">&ldquo;{step.question}&rdquo;</p>
                      <p className="mt-1 text-[11px] text-slate-600">
                        <strong className="text-slate-800">Pass:</strong> {step.passSignal}
                      </p>
                    </div>
                  ));
                })()}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
