"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ScanJobItemRow, ScanJobRow, ScanRow } from "@/db/schema";
import type { WorkspaceRole } from "@/lib/security/session";
import { trackAppEvent } from "@/components/AnalyticsTracker";
import { PermissionDeniedState } from "@/components/ui/StateViews";
import { JobProgressCard } from "@/components/workspace/JobProgressCard";
import {
  SUPPORTED_PLATFORMS_UI,
  UI_CONSTRAINTS,
  type SupportedPlatform,
  type WizardStep,
} from "./constants";
import { StepIndicator } from "./new-research/StepIndicator";
import { DefineResearchStep } from "./new-research/DefineResearchStep";
import { MarketsPlatformsStep } from "./new-research/MarketsPlatformsStep";
import { ReviewStartStep } from "./new-research/ReviewStartStep";

interface WorkspaceDashboardProps {
  initialJobs: ScanJobRow[];
  initialWorkspaceId: string;
  initialRole: WorkspaceRole;
  initialCountryCode?: string;
  initialTopic?: string;
  totalSupportedMarkets: number;
}

export function WorkspaceDashboard({
  initialJobs,
  initialWorkspaceId,
  initialRole,
  initialCountryCode,
  initialTopic,
  totalSupportedMarkets,
}: WorkspaceDashboardProps) {

  const [jobs, setJobs] = useState<ScanJobRow[]>(initialJobs);
  const [workspaceId, setWorkspaceId] = useState<string>(initialWorkspaceId);
  const [role, setRole] = useState<WorkspaceRole>(initialRole);

  // Guided 3-step research creation state
  const defaultCountry =
    initialCountryCode && /^[A-Z]{2,3}$/i.test(initialCountryCode)
      ? initialCountryCode.toUpperCase()
      : "US";
  const [wizardStep, setWizardStep] = useState<WizardStep>(
    initialTopic ? 1 : initialCountryCode ? 2 : 1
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
  const [customTopic, setCustomTopic] = useState(initialTopic ?? "");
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

  const canWrite = role === "owner" || role === "admin" || role === "researcher";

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
      setJobs(json.jobs ?? []);
      if (json.workspace) {
        setWorkspaceId(json.workspace.workspaceId);
        setRole(json.workspace.role);
      }
    } catch {
      // Non-fatal: the job card keeps its last known state
    }
  }, []);

  useEffect(() => {
    if (initialCountryCode && /^[A-Z]{2,3}$/i.test(initialCountryCode)) {
      const code = initialCountryCode.toUpperCase();
      setSelectedCountries([code]);
      setInspectorCountry(code);
      setWizardStep(2);
    }
  }, [initialCountryCode]);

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
            if (j.job.status === "running" || j.job.status === "queued") {
              setWizardStep(4);
            }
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
      // Every scan (1 or many countries) runs as a durable D1 job so progress shows on step 4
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
      setWizardStep(4);
      void trackAppEvent({
        route: "/",
        section: `scan:${selectedCountries.join(",")}`.slice(0, 120),
        eventType: "scan_run",
      });
      setIsSubmitting(false);
      await driveDurableJobSteps(created.job.id);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Failed to start research"
      );
      setIsSubmitting(false);
    }
  };

  const jobProgress = activeJobState && (
    <JobProgressCard
      job={activeJobState.job}
      items={activeJobState.items}
      isStepping={isSteppingJob}
      canWrite={canWrite}
      onResumeJob={(id) => void driveDurableJobSteps(id)}
      onCancelJob={(id) => void handleCancelJob(id)}
      onRetryFailed={(id) => void handleRetryJob(id)}
    />
  );

  return (
    <div className="space-y-6">
      <div className="space-y-6">
          {!canWrite ? (
            <PermissionDeniedState
              title="Read-only client role active"
              message="Your current workspace session is set to Read-Only Client. Ask a workspace owner for Researcher access to start new market scans."
            />
          ) : (
            <div className="w-full">
              <div className="space-y-6">
                <StepIndicator
                  step={wizardStep}
                  onStepChange={setWizardStep}
                  hasRun={Boolean(activeJobState)}
                />

                {wizardStep === 1 && (
                  <DefineResearchStep
                    customTopic={customTopic}
                    targetCustomer={targetCustomer}
                    objective={objective}
                    onCustomTopicChange={setCustomTopic}
                    onTargetCustomerChange={setTargetCustomer}
                    onObjectiveChange={setObjective}
                    onContinue={() => setWizardStep(2)}
                  />
                )}

                {wizardStep === 2 && (
                  <MarketsPlatformsStep
                    selectedCountries={selectedCountries}
                    inspectorCountry={inspectorCountry}
                    selectedPlatforms={selectedPlatforms}
                    onSelectedCountriesChange={setSelectedCountries}
                    onInspectCountry={setInspectorCountry}
                    onTogglePlatform={togglePlatform}
                    onSelectAllPlatforms={selectAllPlatforms}
                    onBack={() => setWizardStep(1)}
                    onContinue={() => setWizardStep(3)}
                  />
                )}

                {wizardStep === 3 && (
                  <ReviewStartStep
                    selectedCountries={selectedCountries}
                    selectedPlatforms={selectedPlatforms}
                    customTopic={customTopic}
                    targetCustomer={targetCustomer}
                    objective={objective}
                    workspaceId={workspaceId}
                    confirmedScope={confirmedScope}
                    onConfirmedScopeChange={setConfirmedScope}
                    submitError={submitError}
                    isSubmitting={isSubmitting}
                    isSteppingJob={isSteppingJob}
                    onBack={() => setWizardStep(2)}
                    onStart={() => void handleStartResearch()}
                  />
                )}

                {wizardStep === 4 && activeJobState && (
                  <div className="space-y-4">
                    {jobProgress}
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmedScope(false);
                          setWizardStep(1);
                        }}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-slate-900 px-5 text-xs font-semibold text-white transition hover:bg-slate-800"
                      >
                        Start another research
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
      </div>
    </div>
  );
}
