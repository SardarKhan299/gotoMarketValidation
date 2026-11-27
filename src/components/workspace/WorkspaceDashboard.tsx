"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BarChart3,
  Check,
  Clock,
  FileText,
  FolderKanban,
  Globe,
  LayoutDashboard,
  Loader2,
  Play,
  Plus,
  Search,
  Settings,
  Trash2,
} from "lucide-react";
import type { ScanJobItemRow, ScanJobRow, ScanRow } from "@/db/schema";
import type { WorkspaceRole } from "@/lib/security/session";
import { useI18n } from "@/lib/i18n/LanguageContext";
import {
  setActiveAnalyticsSection,
  trackAppEvent,
} from "@/components/AnalyticsTracker";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PartialDataBanner,
  PermissionDeniedState,
} from "@/components/ui/StateViews";
import { JobProgressCard } from "@/components/workspace/JobProgressCard";

const SUPPORTED_PLATFORMS_UI = ["Web / SaaS", "Android", "iOS"] as const;
type SupportedPlatform = (typeof SUPPORTED_PLATFORMS_UI)[number];

const UI_CONSTRAINTS = {
  maxTopicLength: 120,
  maxCustomerLength: 120,
  maxObjectiveLength: 200,
  maxIdempotencyKeyLength: 80,
} as const;

const CountrySelector = dynamic(
  () =>
    import("@/components/workspace/CountrySelector").then(
      (m) => m.CountrySelector
    ),
  { loading: () => <LoadingState label="Loading 50-country selector..." rows={3} /> }
);

const MarketInspectorPanel = dynamic(
  () =>
    import("@/components/workspace/MarketInspectorPanel").then(
      (m) => m.MarketInspectorPanel
    ),
  { loading: () => <LoadingState label="Loading market inspector..." rows={3} /> }
);

const BenchmarksTable = dynamic(
  () =>
    import("@/components/workspace/BenchmarksTable").then(
      (m) => m.BenchmarksTable
    ),
  { loading: () => <LoadingState label="Loading 50-country benchmarks..." rows={4} /> }
);

const ReportsAndSharesView = dynamic(
  () =>
    import("@/components/workspace/ReportsAndSharesView").then(
      (m) => m.ReportsAndSharesView
    ),
  { loading: () => <LoadingState label="Loading reports & share links..." rows={3} /> }
);

const WorkspaceSettingsView = dynamic(
  () =>
    import("@/components/workspace/WorkspaceSettingsView").then(
      (m) => m.WorkspaceSettingsView
    ),
  { loading: () => <LoadingState label="Loading workspace settings..." rows={2} /> }
);

export type WorkspaceSection =
  | "overview"
  | "new"
  | "scans"
  | "benchmarks"
  | "reports"
  | "settings";

interface WorkspaceDashboardProps {
  initialScans: ScanRow[];
  initialJobs: ScanJobRow[];
  initialWorkspaceId: string;
  initialRole: WorkspaceRole;
  initialLoadError: string | null;
  initialSection: WorkspaceSection;
  initialCountryCode?: string;
  totalSupportedMarkets: number;
}

export function WorkspaceDashboard({
  initialScans,
  initialJobs,
  initialWorkspaceId,
  initialRole,
  initialLoadError,
  initialSection,
  initialCountryCode,
  totalSupportedMarkets,
}: WorkspaceDashboardProps) {
  const router = useRouter();
  const { t } = useI18n();

  const [section, setSection] = useState<WorkspaceSection>(initialSection);
  const [scans, setScans] = useState<ScanRow[]>(initialScans);
  const [jobs, setJobs] = useState<ScanJobRow[]>(initialJobs);
  const [workspaceId, setWorkspaceId] = useState<string>(initialWorkspaceId);
  const [role, setRole] = useState<WorkspaceRole>(initialRole);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(initialLoadError);

  // Guided 3-step research creation state
  const defaultCountry =
    initialCountryCode && /^[A-Z]{2,3}$/i.test(initialCountryCode)
      ? initialCountryCode.toUpperCase()
      : "US";
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3>(
    initialCountryCode ? 2 : 1
  );
  const [selectedCountries, setSelectedCountries] = useState<string[]>([
    defaultCountry,
  ]);
  const [inspectorCountry, setInspectorCountry] = useState<string>(defaultCountry);
  const [selectedPlatforms, setSelectedPlatforms] = useState<SupportedPlatform[]>([
    "Web / SaaS",
    "Android",
    "iOS",
  ]);
  const [customTopic, setCustomTopic] = useState("");
  const [targetCustomer, setTargetCustomer] = useState("");
  const [objective, setObjective] = useState("");
  const [confirmedScope, setConfirmedScope] = useState(false);

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeJobState, setActiveJobState] = useState<{
    job: ScanJobRow;
    items: ScanJobItemRow[];
  } | null>(null);
  const [isSteppingJob, setIsSteppingJob] = useState(false);
  const cancelLoopRef = useRef(false);

  // Saved scans search filter
  const [scanSearch, setScanSearch] = useState("");

  const canWrite = role === "owner" || role === "admin" || role === "researcher";
  const canAdmin = role === "owner" || role === "admin";

  // Stable idempotency key per research configuration draft so double-clicks never duplicate jobs
  const draftSignature = useMemo(
    () =>
      JSON.stringify({
        w: workspaceId,
        c: [...selectedCountries].sort(),
        p: [...selectedPlatforms].sort(),
        t: customTopic.trim(),
        cust: targetCustomer.trim(),
        obj: objective.trim(),
      }),
    [
      workspaceId,
      selectedCountries,
      selectedPlatforms,
      customTopic,
      targetCustomer,
      objective,
    ]
  );
  const [draftNonce, setDraftNonce] = useState<string>(() =>
    Math.random().toString(36).slice(2, 10)
  );
  useEffect(() => {
    setDraftNonce(Math.random().toString(36).slice(2, 10));
    setConfirmedScope(false);
  }, [draftSignature]);

  const refreshWorkspaceData = useCallback(async () => {
    setLoadingList(true);
    setListError(null);
    try {
      const res = await fetch("/api/scans");
      const json = (await res.json()) as {
        scans?: ScanRow[];
        jobs?: ScanJobRow[];
        workspace?: { workspaceId: string; role: WorkspaceRole };
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || "Failed to load workspace scans");
      }
      setScans(json.scans ?? []);
      setJobs(json.jobs ?? []);
      if (json.workspace) {
        setWorkspaceId(json.workspace.workspaceId);
        setRole(json.workspace.role);
      }
    } catch (err) {
      setListError(
        err instanceof Error ? err.message : "Failed to load workspace data"
      );
    } finally {
      setLoadingList(false);
    }
  }, []);

  // Sync URL ?view= and ?country= navigation changes cleanly
  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    if (initialCountryCode && /^[A-Z]{2,3}$/i.test(initialCountryCode)) {
      const code = initialCountryCode.toUpperCase();
      setSelectedCountries([code]);
      setInspectorCountry(code);
      setSection("new");
      setWizardStep(2);
    }
  }, [initialCountryCode]);

  const switchSection = (next: WorkspaceSection) => {
    setSection(next);
    setActiveAnalyticsSection(`workspace:${next}`);
    void trackAppEvent({ route: "/", section: `workspace:${next}`, eventType: "tab_switch" });
  };

  const togglePlatform = (platform: SupportedPlatform) => {
    setSelectedPlatforms((prev) => {
      if (prev.includes(platform)) {
        if (prev.length === 1) return prev;
        return prev.filter((p) => p !== platform);
      }
      return [...prev, platform];
    });
  };

  const selectAllPlatforms = () => {
    setSelectedPlatforms([...SUPPORTED_PLATFORMS_UI]);
  };

  const driveDurableJobSteps = useCallback(
    async (jobId: string) => {
      setIsSteppingJob(true);
      cancelLoopRef.current = false;
      try {
        let keepGoing = true;
        while (keepGoing && !cancelLoopRef.current) {
          const res = await fetch(`/api/jobs/${jobId}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "step" }),
          });
          const json = (await res.json()) as {
            state?: { job: ScanJobRow; items: ScanJobItemRow[] };
            hasMoreQueued?: boolean;
            error?: string;
          };
          if (!res.ok || !json.state) {
            throw new Error(json.error || "Failed to advance research job");
          }
          setActiveJobState(json.state);
          keepGoing =
            Boolean(json.hasMoreQueued) && json.state.job.status !== "cancelled";
        }
        await refreshWorkspaceData();
      } catch (err) {
        setSubmitError(
          err instanceof Error ? err.message : "Batch step interrupted"
        );
      } finally {
        setIsSteppingJob(false);
      }
    },
    [refreshWorkspaceData]
  );

  // Hydrate active job details if there is an unfinished job on load
  useEffect(() => {
    const unfinished = jobs.find(
      (j) =>
        j.status === "running" ||
        j.status === "queued" ||
        j.status === "completed_with_errors"
    );
    if (unfinished && !activeJobState) {
      void fetch(`/api/jobs/${unfinished.id}`)
        .then((r) =>
          r.ok
            ? (r.json() as Promise<{ job?: ScanJobRow; items?: ScanJobItemRow[] }>)
            : null
        )
        .then((j) => {
          if (j?.job && j?.items) {
            setActiveJobState({ job: j.job, items: j.items });
          }
        })
        .catch(() => {});
    }
  }, [jobs, activeJobState]);

  const handleCancelJob = async (jobId: string) => {
    cancelLoopRef.current = true;
    try {
      const res = await fetch(`/api/jobs/${jobId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel" }),
      });
      const json = (await res.json()) as {
        state?: { job: ScanJobRow; items: ScanJobItemRow[] };
      };
      if (json.state) setActiveJobState(json.state);
      await refreshWorkspaceData();
    } catch {
      // Handled via state refresh
    }
  };

  const handleRetryJob = async (jobId: string) => {
    setSubmitError(null);
    try {
      const res = await fetch(`/api/jobs/${jobId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "retry" }),
      });
      const json = (await res.json()) as {
        state?: { job: ScanJobRow; items: ScanJobItemRow[] };
        hasMoreQueued?: boolean;
        error?: string;
      };
      if (!res.ok || !json.state) {
        throw new Error(json.error || "Failed to retry failed markets");
      }
      setActiveJobState(json.state);
      if (json.hasMoreQueued) {
        await driveDurableJobSteps(jobId);
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Failed to retry job");
    }
  };

  const handleStartResearch = async () => {
    if (!canWrite || isSubmitting || selectedCountries.length === 0) return;
    setIsSubmitting(true);
    setSubmitError(null);

    const idempotencyKey = `req_${workspaceId}_${selectedCountries.join("-")}_${draftNonce}`.slice(
      0,
      UI_CONSTRAINTS.maxIdempotencyKeyLength
    );

    try {
      if (selectedCountries.length === 1) {
        const targetCode = selectedCountries[0];
        const res = await fetch("/api/scans", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": idempotencyKey,
          },
          body: JSON.stringify({
            countryCode: targetCode,
            platforms: selectedPlatforms,
            ...(customTopic.trim() ? { customTopic: customTopic.trim() } : {}),
            ...(targetCustomer.trim()
              ? { targetCustomer: targetCustomer.trim() }
              : {}),
            ...(objective.trim() ? { objective: objective.trim() } : {}),
            idempotencyKey,
          }),
        });
        const data = (await res.json()) as {
          scanId?: string;
          error?: string;
        };
        if (!res.ok || !data.scanId) {
          throw new Error(data.error || "Failed to execute live market scan");
        }
        void trackAppEvent({
          route: "/",
          section: `scan:${targetCode}`,
          eventType: "scan_run",
        });
        router.push(`/results/${data.scanId}`);
        return;
      }

      // Multi-country durable D1 job
      const createRes = await fetch("/api/jobs", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          countryCodes: selectedCountries,
          platforms: selectedPlatforms,
          ...(customTopic.trim() ? { customTopic: customTopic.trim() } : {}),
          ...(targetCustomer.trim()
            ? { targetCustomer: targetCustomer.trim() }
            : {}),
          ...(objective.trim() ? { objective: objective.trim() } : {}),
          idempotencyKey,
        }),
      });
      const created = (await createRes.json()) as {
        job?: ScanJobRow;
        items?: ScanJobItemRow[];
        error?: string;
      };
      if (!createRes.ok || !created.job || !created.items) {
        throw new Error(created.error || "Failed to create batch research job");
      }

      setActiveJobState({ job: created.job, items: created.items });
      setIsSubmitting(false);
      await driveDurableJobSteps(created.job.id);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Failed to start research"
      );
      setIsSubmitting(false);
    }
  };

  const handleDeleteScan = async (scanId: string) => {
    if (!canAdmin) return;
    try {
      const res = await fetch(`/api/scans/${scanId}`, { method: "DELETE" });
      if (res.ok) {
        setScans((prev) => prev.filter((s) => s.id !== scanId));
      }
    } catch {
      // Non-fatal
    }
  };

  const filteredScans = useMemo(() => {
    const q = scanSearch.trim().toLowerCase();
    if (!q) return scans;
    return scans.filter(
      (s) =>
        s.countryCode.toLowerCase().includes(q) ||
        s.countryName.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        (s.customTopic ?? "").toLowerCase().includes(q)
    );
  }, [scans, scanSearch]);

  const distinctScannedMarketsCount = useMemo(
    () => new Set(scans.map((s) => s.countryCode)).size,
    [scans]
  );

  const partialScansCount = useMemo(
    () => scans.filter((s) => s.status === "completed_with_errors").length,
    [scans]
  );

  const startButtonLabel =
    selectedCountries.length === 0
      ? "Select at least 1 market"
      : selectedCountries.length === 1
        ? `Start research (${selectedCountries[0]})`
        : `Start research for ${selectedCountries.length} markets`;

  return (
    <div className="space-y-6">
      {/* Primary Workspace Navigation Tabs */}
      <nav
        aria-label="Workspace sections"
        className="flex flex-wrap items-center gap-1 border-b border-slate-200"
      >
        {(
          [
            { id: "overview", label: "Overview", icon: LayoutDashboard },
            { id: "new", label: t.tabNewScan || "New Research", icon: Plus },
            {
              id: "scans",
              label: t.tabSavedScans || "Saved Scans",
              icon: FolderKanban,
              badge: listError ? "!" : String(scans.length),
            },
            {
              id: "benchmarks",
              label: "Costs & CPI",
              icon: BarChart3,
            },
            {
              id: "reports",
              label: "Reports",
              icon: FileText,
            },
            {
              id: "settings",
              label: "Settings",
              icon: Settings,
            },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? "page" : undefined}
              onClick={() => switchSection(item.id)}
              className={`inline-flex min-h-[44px] items-center gap-2 border-b-2 px-3.5 text-xs font-semibold transition ${
                active
                  ? "border-blue-700 text-blue-700"
                  : "border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{item.label}</span>
              {"badge" in item && item.badge !== undefined && (
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[11px] ${
                    listError
                      ? "bg-rose-100 text-rose-800"
                      : "bg-slate-200 text-slate-800"
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* SECTION 1: OVERVIEW (Clean, Non-Cluttered Landing Workspace) */}
      {section === "overview" && (
        <div className="space-y-6">
          {/* Real Data-Backed Summary Strip */}
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <dt className="text-xs font-medium text-slate-600">
                Saved Research Snapshots
              </dt>
              <dd className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {listError ? "—" : scans.length}
              </dd>
              <div className="mt-1 text-[11px] text-slate-500">
                Workspace: <span className="font-mono">{workspaceId}</span> ({role})
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <dt className="text-xs font-medium text-slate-600">
                Distinct Markets Researched
              </dt>
              <dd className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {listError ? "—" : distinctScannedMarketsCount}
                <span className="text-sm font-normal text-slate-500">
                  {" "}
                  / {totalSupportedMarkets}
                </span>
              </dd>
              <div className="mt-1 text-[11px] text-slate-500">
                Tiers 1–4 supported capabilities
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <dt className="text-xs font-medium text-slate-600">
                Latest Research Status
              </dt>
              <dd className="mt-2 font-mono text-lg font-bold text-slate-900">
                {scans[0]
                  ? `${scans[0].countryCode} · ${scans[0].status}`
                  : "No runs yet"}
              </dd>
              <div className="mt-1 text-[11px] text-slate-500">
                {scans[0]
                  ? `${scans[0].totalCollected} verified items (${new Date(
                      scans[0].createdAt
                    ).toLocaleDateString()})`
                  : "Ready to start new research"}
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
              <div>
                <dt className="text-xs font-medium text-slate-600">
                  Quick Action
                </dt>
                <dd className="mt-1 text-xs text-slate-700">
                  Define a problem niche or run a country discovery scan.
                </dd>
              </div>
              <button
                type="button"
                onClick={() => switchSection("new")}
                className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white transition hover:bg-slate-800"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Start new research</span>
              </button>
            </div>
          </dl>

          {partialScansCount > 0 && (
            <PartialDataBanner
              message={`${partialScansCount} research snapshot(s) completed with partial upstream provider errors. Successful findings were preserved.`}
            />
          )}

          {activeJobState && (
            <JobProgressCard
              job={activeJobState.job}
              items={activeJobState.items}
              isStepping={isSteppingJob}
              canWrite={canWrite}
              onResumeJob={(id) => void driveDurableJobSteps(id)}
              onCancelJob={(id) => void handleCancelJob(id)}
              onRetryFailed={(id) => void handleRetryJob(id)}
            />
          )}

          {/* Recent Workspace Activity */}
          {loadingList ? (
            <LoadingState label="Refreshing saved research..." rows={3} />
          ) : listError ? (
            <ErrorState
              title="Could not load workspace research"
              message={listError}
              onRetry={() => void refreshWorkspaceData()}
            />
          ) : scans.length === 0 ? (
            <EmptyState
              title="No saved research in this workspace yet"
              description="Launch a guided single-country or multi-country scan across any of the 50 supported Tier-1 to Tier-4 markets."
              actionLabel="Start new research"
              onAction={() => switchSection("new")}
            />
          ) : (
            <section className="rounded-xl border border-slate-200 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-6 py-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Recent Research Activity
                  </h2>
                  <p className="text-xs text-slate-600">
                    Persisted country snapshots in Cloudflare D1 ({scans.length} saved).
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => switchSection("scans")}
                    className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    View all ({scans.length})
                  </button>
                </div>
              </div>

              <div className="divide-y divide-slate-100">
                {scans.slice(0, 5).map((scan) => (
                  <div
                    key={scan.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <span className="inline-flex h-8 w-10 items-center justify-center rounded-md bg-slate-100 font-mono text-xs font-bold text-slate-900">
                        {scan.countryCode}
                      </span>
                      <div>
                        <div className="font-semibold text-slate-900">
                          {scan.countryName}
                          {scan.customTopic ? ` · ${scan.customTopic}` : ""}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {new Date(scan.createdAt).toLocaleDateString()} ·{" "}
                          {scan.status} · {scan.totalCollected} verified URLs
                        </div>
                      </div>
                    </div>

                    <Link
                      href={`/results/${scan.id}`}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 font-semibold text-slate-900 hover:bg-slate-50"
                    >
                      <span>Open report</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* SECTION 2: NEW RESEARCH — 3-STEP GUIDED WORKFLOW */}
      {section === "new" && (
        <div className="space-y-6">
          {!canWrite ? (
            <PermissionDeniedState
              title="Read-only client role active"
              message="Your current workspace session is set to Read-Only Client. Switch to Researcher, Admin, or Owner in Settings to start new market scans."
            />
          ) : (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-7">
                {/* Step Indicator */}
                <ol
                  aria-label="Research creation steps"
                  className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-white p-2 text-xs"
                >
                  {(
                    [
                      { num: 1, title: "1. Define research" },
                      { num: 2, title: "2. Markets & platforms" },
                      { num: 3, title: "3. Review & start" },
                    ] as const
                  ).map((st) => {
                    const current = wizardStep === st.num;
                    return (
                      <li key={st.num}>
                        <button
                          type="button"
                          aria-current={current ? "step" : undefined}
                          onClick={() => setWizardStep(st.num)}
                          className={`flex min-h-[44px] w-full items-center justify-center rounded-lg px-2 font-semibold transition ${
                            current
                              ? "bg-slate-900 text-white"
                              : "text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          {st.title}
                        </button>
                      </li>
                    );
                  })}
                </ol>

                {/* Step 1: Define the Research */}
                {wizardStep === 1 && (
                  <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900">
                        Step 1 — Define the research
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-600">
                        Enter a specific industry, problem, or regulatory topic, or leave blank for broad country pain discovery.
                      </p>
                    </div>

                    <div>
                      <label
                        htmlFor="research-topic-input"
                        className="block text-xs font-semibold text-slate-900"
                      >
                        Idea, problem, industry, or niche (Optional)
                      </label>
                      <input
                        id="research-topic-input"
                        type="text"
                        maxLength={UI_CONSTRAINTS.maxTopicLength}
                        value={customTopic}
                        onChange={(e) => setCustomTopic(e.target.value)}
                        placeholder="e.g. e-invoicing compliance, clinic scheduling, contractor payroll"
                        className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-500 focus:border-blue-700 focus:outline-none"
                      />
                      <p className="mt-1 text-[11px] text-slate-500">
                        Max {UI_CONSTRAINTS.maxTopicLength} characters ({customTopic.length}/{UI_CONSTRAINTS.maxTopicLength}).
                      </p>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="target-customer-input"
                          className="block text-xs font-semibold text-slate-900"
                        >
                          Target customer (Optional)
                        </label>
                        <input
                          id="target-customer-input"
                          type="text"
                          maxLength={UI_CONSTRAINTS.maxCustomerLength}
                          value={targetCustomer}
                          onChange={(e) => setTargetCustomer(e.target.value)}
                          placeholder="e.g. Freelancers, 5–50 seat agencies, dental clinics"
                          className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-500 focus:border-blue-700 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="research-objective-input"
                          className="block text-xs font-semibold text-slate-900"
                        >
                          Research objective (Optional)
                        </label>
                        <input
                          id="research-objective-input"
                          type="text"
                          maxLength={UI_CONSTRAINTS.maxObjectiveLength}
                          value={objective}
                          onChange={(e) => setObjective(e.target.value)}
                          placeholder="e.g. Compare DACH vs Benelux compliance pain"
                          className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-500 focus:border-blue-700 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end border-t border-slate-100 pt-4">
                      <button
                        type="button"
                        onClick={() => setWizardStep(2)}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-slate-900 px-5 text-xs font-semibold text-white hover:bg-slate-800"
                      >
                        <span>Continue to markets &amp; platforms</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </section>
                )}

                {/* Step 2: Select Markets & Platforms */}
                {wizardStep === 2 && (
                  <section className="space-y-6 rounded-xl border border-slate-200 bg-white p-6">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900">
                        Step 2 — Select markets and platforms
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-600">
                        Search by country name or ISO code, filter by tier or region, and choose independent target platforms.
                      </p>
                    </div>

                    <CountrySelector
                      selectedCodes={selectedCountries}
                      activeInspectorCode={inspectorCountry}
                      onChangeSelectedCodes={setSelectedCountries}
                      onInspectCountry={setInspectorCountry}
                    />

                    {/* Independent Platform Selection + Single Select All Action */}
                    <div className="border-t border-slate-100 pt-5">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="text-sm font-semibold text-slate-900">
                            Platform scope
                          </h3>
                          <p className="text-xs text-slate-600">
                            Toggle independent platforms to include in discovery.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={selectAllPlatforms}
                          disabled={selectedPlatforms.length === SUPPORTED_PLATFORMS_UI.length}
                          className="inline-flex min-h-[44px] items-center rounded-lg px-3 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:text-slate-400"
                        >
                          Select all
                        </button>
                      </div>

                      <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                        {SUPPORTED_PLATFORMS_UI.map((platform) => {
                          const active = selectedPlatforms.includes(platform);
                          return (
                            <button
                              key={platform}
                              type="button"
                              aria-pressed={active}
                              onClick={() => togglePlatform(platform)}
                              className={`flex min-h-[44px] items-center justify-between rounded-lg border px-3.5 text-xs font-semibold transition ${
                                active
                                  ? "border-blue-700 bg-blue-50 text-blue-950"
                                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                              }`}
                            >
                              <span>{platform}</span>
                              {active && (
                                <Check
                                  className="h-4 w-4 text-blue-700"
                                  aria-hidden="true"
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                      <button
                        type="button"
                        onClick={() => setWizardStep(1)}
                        className="inline-flex min-h-[44px] items-center rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                      >
                        Back to definition
                      </button>
                      <button
                        type="button"
                        disabled={selectedCountries.length === 0}
                        onClick={() => setWizardStep(3)}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-slate-900 px-5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                      >
                        <span>Review request ({selectedCountries.length})</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </section>
                )}

                {/* Step 3: Review and Start */}
                {wizardStep === 3 && (
                  <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 text-xs">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900">
                        Step 3 — Review and start
                      </h2>
                      <p className="mt-0.5 text-slate-600">
                        Verify selected markets, platforms, and runtime scope before launching live queries.
                      </p>
                    </div>

                    <dl className="divide-y divide-slate-100 rounded-lg border border-slate-200 px-4">
                      <div className="py-3">
                        <dt className="font-medium text-slate-600">Selected markets ({selectedCountries.length})</dt>
                        <dd className="mt-1 font-mono font-semibold text-slate-900">
                          {selectedCountries.length > 0
                            ? selectedCountries.join(", ")
                            : "None selected"}
                        </dd>
                      </div>
                      <div className="py-3">
                        <dt className="font-medium text-slate-600">Selected platforms</dt>
                        <dd className="mt-1 font-semibold text-slate-900">
                          {selectedPlatforms.join(", ")}
                        </dd>
                      </div>
                      <div className="py-3">
                        <dt className="font-medium text-slate-600">Research focus</dt>
                        <dd className="mt-1 text-slate-800">
                          {customTopic.trim()
                            ? customTopic.trim()
                            : "Broad country regulatory, workflow & storefront pain discovery"}
                          {targetCustomer.trim()
                            ? ` · Customer: ${targetCustomer.trim()}`
                            : ""}
                          {objective.trim() ? ` · Objective: ${objective.trim()}` : ""}
                        </dd>
                      </div>
                      <div className="py-3">
                        <dt className="font-medium text-slate-600">
                          Scope, usage &amp; runtime limitations
                        </dt>
                        <dd className="mt-1 space-y-1 leading-relaxed text-slate-600">
                          <p>
                            • Queries live public feeds (World Bank, Wikipedia, Hacker News, StackExchange, GitHub, Reddit/PullPush, App Store/Play, Google News RSS) within a bounded 34-request harvest + 10-request competitor budget per country on Cloudflare Workers.
                          </p>
                          <p>
                            • Optional paid APIs (Gemini AI synthesis, Serper Google SERP) are called only if configured in Worker secrets and incur usage on your respective provider accounts when enabled.
                          </p>
                          {selectedCountries.length > 1 && (
                            <p>
                              • Multi-country batches persist a durable job in Cloudflare D1 and advance 1 country per step so partial progress survives refreshes or upstream errors.
                            </p>
                          )}
                        </dd>
                      </div>
                    </dl>

                    <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <input
                        type="checkbox"
                        checked={confirmedScope}
                        onChange={(e) => setConfirmedScope(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-blue-700"
                      />
                      <span className="leading-relaxed text-slate-800">
                        Confirm scope: execute live outbound queries for{" "}
                        <strong>{selectedCountries.length}</strong> market(s) across{" "}
                        <strong>{selectedPlatforms.join(", ")}</strong> and persist findings to workspace{" "}
                        <span className="font-mono">{workspaceId}</span>.
                      </span>
                    </label>

                    {submitError && (
                      <ErrorState
                        title="Research execution error"
                        message={submitError}
                        onRetry={() => void handleStartResearch()}
                      />
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                      <button
                        type="button"
                        onClick={() => setWizardStep(2)}
                        disabled={isSubmitting}
                        className="inline-flex min-h-[44px] items-center rounded-lg border border-slate-300 bg-white px-4 font-semibold text-slate-800 hover:bg-slate-50"
                      >
                        Back to markets
                      </button>

                      <button
                        type="button"
                        disabled={
                          isSubmitting ||
                          isSteppingJob ||
                          selectedCountries.length === 0 ||
                          !confirmedScope
                        }
                        onClick={() => void handleStartResearch()}
                        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {isSubmitting ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                            <span>Starting research...</span>
                          </>
                        ) : (
                          <>
                            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                            <span>{startButtonLabel}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </section>
                )}

                {activeJobState && (
                  <JobProgressCard
                    job={activeJobState.job}
                    items={activeJobState.items}
                    isStepping={isSteppingJob}
                    canWrite={canWrite}
                    onResumeJob={(id) => void driveDurableJobSteps(id)}
                    onCancelJob={(id) => void handleCancelJob(id)}
                    onRetryFailed={(id) => void handleRetryJob(id)}
                  />
                )}
              </div>

              {/* Contextual Right Column: Market Inspector ("Costs & CPI" Default) */}
              <div className="lg:col-span-5">
                <MarketInspectorPanel countryCode={inspectorCountry} />
              </div>
            </div>
          )}
        </div>
      )}

      {/* SECTION 3: PROJECTS / SAVED SCANS */}
      {section === "scans" && (
        <div className="space-y-5">
          {activeJobState && (
            <JobProgressCard
              job={activeJobState.job}
              items={activeJobState.items}
              isStepping={isSteppingJob}
              canWrite={canWrite}
              onResumeJob={(id) => void driveDurableJobSteps(id)}
              onCancelJob={(id) => void handleCancelJob(id)}
              onRetryFailed={(id) => void handleRetryJob(id)}
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative min-w-[240px] flex-1">
              <label htmlFor="saved-scans-search" className="sr-only">
                Search saved scans
              </label>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                aria-hidden="true"
              />
              <input
                id="saved-scans-search"
                type="search"
                value={scanSearch}
                onChange={(e) => setScanSearch(e.target.value)}
                placeholder="Search saved scans by country, ISO code, topic, or scan ID..."
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-500 focus:border-blue-700 focus:outline-none"
              />
            </div>

            {canWrite && (
              <button
                type="button"
                onClick={() => switchSection("new")}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Start new research</span>
              </button>
            )}
          </div>

          {loadingList ? (
            <LoadingState label="Loading saved scans..." rows={4} />
          ) : listError ? (
            <ErrorState
              title="Failed to load saved scans"
              message={listError}
              onRetry={() => void refreshWorkspaceData()}
            />
          ) : filteredScans.length === 0 ? (
            <EmptyState
              title={
                scans.length === 0
                  ? "No saved scans in this workspace"
                  : "No saved scans match your filter"
              }
              description={
                scans.length === 0
                  ? "Completed country research snapshots are stored in Cloudflare D1 and appear here automatically."
                  : "Clear or adjust your search filter to view all saved workspace scans."
              }
              actionLabel={scans.length === 0 ? "Start new research" : "Clear filter"}
              onAction={() =>
                scans.length === 0 ? switchSection("new") : setScanSearch("")
              }
            />
          ) : (
            <>
              {/* Mobile Responsive Row Cards (< md) */}
              <div className="grid gap-3 md:hidden">
                {filteredScans.map((scan) => {
                  let platforms: string[] = [];
                  try {
                    platforms = JSON.parse(scan.platformsJson) as string[];
                  } catch {
                    platforms = ["Web / SaaS", "Android", "iOS"];
                  }
                  return (
                    <article
                      key={scan.id}
                      className="rounded-xl border border-slate-200 bg-white p-4 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="mr-2 rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                            {scan.countryCode}
                          </span>
                          <span className="font-semibold text-slate-900">
                            {scan.countryName}
                          </span>
                        </div>
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700">
                          {scan.status}
                        </span>
                      </div>
                      <div className="mt-2 space-y-1 text-slate-600">
                        <div className="font-mono text-[11px]">{scan.id}</div>
                        <div>Platforms: {platforms.join(", ")}</div>
                        <div>
                          {scan.totalCollected} verified items ·{" "}
                          {new Date(scan.createdAt).toLocaleDateString()}
                        </div>
                      </div>
                      <div className="mt-3 flex items-center gap-2">
                        <Link
                          href={`/results/${scan.id}`}
                          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-lg bg-slate-900 px-3 font-semibold text-white"
                        >
                          <span>Open report</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                        {canAdmin && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteScan(scan.id)}
                            aria-label={`Delete scan ${scan.id}`}
                            className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-rose-200 px-3 text-rose-700 hover:bg-rose-50"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Desktop Semantic Table (md+) */}
              <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white md:block">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
                      <tr>
                        <th scope="col" className="px-5 py-3">Market</th>
                        <th scope="col" className="px-4 py-3">Focus / Scan ID</th>
                        <th scope="col" className="px-4 py-3">Platforms</th>
                        <th scope="col" className="px-4 py-3">Status</th>
                        <th scope="col" className="px-4 py-3">Evidence</th>
                        <th scope="col" className="px-4 py-3">Date</th>
                        <th scope="col" className="px-5 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredScans.map((scan) => {
                        let platforms: string[] = [];
                        try {
                          platforms = JSON.parse(scan.platformsJson) as string[];
                        } catch {
                          platforms = ["Web / SaaS", "Android", "iOS"];
                        }
                        return (
                          <tr key={scan.id} className="hover:bg-slate-50/80">
                            <td className="px-5 py-3 font-semibold text-slate-900">
                              <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-800">
                                {scan.countryCode}
                              </span>
                              {scan.countryName}
                            </td>
                            <td className="px-4 py-3">
                              {scan.customTopic && (
                                <div className="font-medium text-slate-900">
                                  {scan.customTopic}
                                </div>
                              )}
                              <div className="font-mono text-[11px] text-slate-500">
                                {scan.id}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-slate-700">
                              {platforms.join(", ")}
                            </td>
                            <td className="px-4 py-3 font-mono text-[11px] text-slate-700">
                              {scan.status}
                            </td>
                            <td className="px-4 py-3 font-mono font-semibold text-slate-900 tabular-nums">
                              {scan.totalCollected} items
                            </td>
                            <td className="px-4 py-3 text-slate-600">
                              {new Date(scan.createdAt).toLocaleDateString()}
                            </td>
                            <td className="px-5 py-3 text-right">
                              <div className="inline-flex items-center justify-end gap-2">
                                <Link
                                  href={`/results/${scan.id}`}
                                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 font-semibold text-slate-900 hover:bg-slate-50"
                                >
                                  <span>Open</span>
                                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                                </Link>
                                {canAdmin && (
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteScan(scan.id)}
                                    aria-label={`Delete scan ${scan.id}`}
                                    className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-slate-200 px-2.5 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* SECTION 4: COST & CPI BENCHMARKS */}
      {section === "benchmarks" && (
        <BenchmarksTable
          onSelectMarketForResearch={(code) => {
            setSelectedCountries([code]);
            setInspectorCountry(code);
            setWizardStep(2);
            switchSection("new");
          }}
        />
      )}

      {/* SECTION 5: REPORTS & SHARE LINKS */}
      {section === "reports" && (
        <ReportsAndSharesView
          scans={scans}
          canAdmin={canAdmin}
          onGoNewResearch={() => switchSection("new")}
        />
      )}

      {/* SECTION 6: SETTINGS */}
      {section === "settings" && (
        <WorkspaceSettingsView
          currentWorkspaceId={workspaceId}
          currentRole={role}
          onWorkspaceChanged={() => void refreshWorkspaceData()}
        />
      )}
    </div>
  );
}
