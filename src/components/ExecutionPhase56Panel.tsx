"use client";

import React, { useEffect, useId, useState } from "react";
import type { ExecutionTrackerRow } from "@/db/schema";
import {
  Check,
  CheckCircle2,
  Loader2,
  Megaphone,
  MousePointerClick,
  Rocket,
  Save,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

type StepStatus = "done" | "started" | "todo";

const STATUS_BADGE: Record<StepStatus, { label: string; variant: "success" | "warning" | "secondary" }> = {
  done: { label: "Done", variant: "success" },
  started: { label: "In progress", variant: "warning" },
  todo: { label: "Not started", variant: "secondary" },
};

/** Labelled number field built on shadcn Input. */
function NumberField({
  label,
  value,
  onChange,
  min = 0,
  max,
  prefix,
  suffix,
  hint,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  prefix?: string;
  suffix?: string;
  hint?: string;
}) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        {prefix && (
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">{prefix}</span>
        )}
        <Input
          id={id}
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          value={value}
          onChange={(e) => onChange(Number(e.target.value) || 0)}
          className={cn("tabular-nums", prefix && "pl-8", suffix && "pr-9")}
        />
        {suffix && (
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">{suffix}</span>
        )}
      </div>
      {hint && <p className="text-[11px] text-slate-500">{hint}</p>}
    </div>
  );
}

/** A metric compared against its target, with a progress bar. */
function TargetMeter({
  label,
  value,
  display,
  target,
  targetLabel,
  lowerIsBetter = false,
}: {
  label: string;
  value: number;
  display: string;
  target: number;
  targetLabel: string;
  lowerIsBetter?: boolean;
}) {
  const hasValue = value > 0;
  const met = hasValue && (lowerIsBetter ? value <= target : value >= target);
  const pct = lowerIsBetter ? (hasValue ? Math.min(100, (target / value) * 100) : 0) : Math.min(100, (value / target) * 100);
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-medium text-slate-700">{label}</span>
        <span className={cn("font-semibold tabular-nums", !hasValue ? "text-slate-400" : met ? "text-emerald-700" : "text-amber-700")}>
          {hasValue ? display : "—"}
        </span>
      </div>
      <Progress value={pct} className="h-1.5" indicatorClassName={met ? "bg-emerald-500" : "bg-amber-400"} />
      <p className="text-[11px] text-slate-500">Target: {targetLabel}</p>
    </div>
  );
}

function StepCard({
  n,
  icon: Icon,
  title,
  description,
  status,
  aside,
  children,
}: {
  n: number;
  icon: LucideIcon;
  title: string;
  description: React.ReactNode;
  status: StepStatus;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  const s = STATUS_BADGE[status];
  return (
    <li className="relative pl-12 sm:pl-14">
      {/* timeline marker */}
      <span
        className={cn(
          "absolute left-0 top-5 flex size-9 items-center justify-center rounded-full border-2 text-sm font-bold sm:size-10",
          status === "done"
            ? "border-emerald-500 bg-emerald-500 text-white"
            : status === "started"
              ? "border-amber-400 bg-white text-amber-700"
              : "border-slate-200 bg-white text-slate-500"
        )}
        aria-hidden="true"
      >
        {status === "done" ? <Check className="size-4" strokeWidth={3} /> : n}
      </span>
      <Card className="gap-4">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-[15px]">
            <Icon className="size-4 text-slate-400" aria-hidden="true" />
            <span>
              <span className="sr-only">Step {n}: </span>
              {title}
            </span>
          </CardTitle>
          <CardDescription className="leading-relaxed">{description}</CardDescription>
          <CardAction>
            <Badge variant={s.variant}>{s.label}</Badge>
          </CardAction>
        </CardHeader>
        <CardContent className="space-y-4">
          {aside}
          {children}
        </CardContent>
      </Card>
    </li>
  );
}

interface ExecutionPhase56PanelProps {
  scanId: string;
  candidateId: string;
  currencySymbol: string;
  isMobilePrimary: boolean;
  recommendedBudgetLabel: string;
  savedTracker?: ExecutionTrackerRow | null;
  onSaved?: (tracker: ExecutionTrackerRow) => void;
}

export function ExecutionPhase56Panel({
  scanId,
  candidateId,
  currencySymbol,
  isMobilePrimary,
  recommendedBudgetLabel,
  savedTracker,
  onSaved,
}: ExecutionPhase56PanelProps) {
  const [infraCostUnits, setInfraCostUnits] = useState(0);
  const [adSpendUnits, setAdSpendUnits] = useState(0);
  const [adClicks, setAdClicks] = useState(0);

  const [usabilityUsersTested, setUsabilityUsersTested] = useState(5);
  const [usabilityUsersPassed, setUsabilityUsersPassed] = useState(0);

  const [scopeLocked, setScopeLocked] = useState(false);
  const [euGdprHosted, setEuGdprHosted] = useState(false);
  const [privacyTosPublished, setPrivacyTosPublished] = useState(false);
  const [dataDeletionTested, setDataDeletionTested] = useState(false);
  const [nonAdvisoryDisclaimer, setNonAdvisoryDisclaimer] = useState(true);
  const [telemetryInstrumented, setTelemetryInstrumented] = useState(false);

  const [day7ActivationPct, setDay7ActivationPct] = useState(0);
  const [medianTtfvHours, setMedianTtfvHours] = useState(0);
  const [day30RetentionPct, setDay30RetentionPct] = useState(0);
  const [depositToPaidPct, setDepositToPaidPct] = useState(0);
  const [activePartnersCount, setActivePartnersCount] = useState(0);
  const [asoPageCvrPct, setAsoPageCvrPct] = useState(0);
  const [asoTrialToPaidPct, setAsoTrialToPaidPct] = useState(0);

  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!savedTracker) {
      setInfraCostUnits(0);
      setAdSpendUnits(0);
      setAdClicks(0);
      setUsabilityUsersTested(5);
      setUsabilityUsersPassed(0);
      setScopeLocked(false);
      setEuGdprHosted(false);
      setPrivacyTosPublished(false);
      setDataDeletionTested(false);
      setNonAdvisoryDisclaimer(true);
      setTelemetryInstrumented(false);
      setDay7ActivationPct(0);
      setMedianTtfvHours(0);
      setDay30RetentionPct(0);
      setDepositToPaidPct(0);
      setActivePartnersCount(0);
      setAsoPageCvrPct(0);
      setAsoTrialToPaidPct(0);
      return;
    }
    setInfraCostUnits(Math.round(savedTracker.infraCostCents / 100));
    setAdSpendUnits(Math.round(savedTracker.adSpendCents / 100));
    setAdClicks(savedTracker.adClicks);
    setUsabilityUsersTested(savedTracker.usabilityUsersTested);
    setUsabilityUsersPassed(savedTracker.usabilityUsersPassed);
    setScopeLocked(Boolean(savedTracker.scopeLocked));
    setEuGdprHosted(Boolean(savedTracker.euGdprHosted));
    setPrivacyTosPublished(Boolean(savedTracker.privacyTosPublished));
    setDataDeletionTested(Boolean(savedTracker.dataDeletionTested));
    setNonAdvisoryDisclaimer(Boolean(savedTracker.nonAdvisoryDisclaimer));
    setTelemetryInstrumented(Boolean(savedTracker.telemetryInstrumented));
    setDay7ActivationPct(savedTracker.day7ActivationPct);
    setMedianTtfvHours(savedTracker.medianTtfvHours);
    setDay30RetentionPct(savedTracker.day30RetentionPct);
    setDepositToPaidPct(savedTracker.depositToPaidPct);
    setActivePartnersCount(savedTracker.activePartnersCount);
    setAsoPageCvrPct(savedTracker.asoPageCvrPct);
    setAsoTrialToPaidPct(savedTracker.asoTrialToPaidPct);
  }, [candidateId, savedTracker]);

  const effectiveCpc = adClicks > 0 ? (adSpendUnits / adClicks).toFixed(2) : "0.00";
  const usabilityPct =
    usabilityUsersTested > 0
      ? Math.round((usabilityUsersPassed / usabilityUsersTested) * 100)
      : 0;
  const passedUsabilityGate = usabilityUsersTested >= 5 && usabilityPct >= 80;
  const passedComplianceChecklist =
    scopeLocked &&
    euGdprHosted &&
    privacyTosPublished &&
    dataDeletionTested &&
    nonAdvisoryDisclaimer &&
    telemetryInstrumented;

  const handleSave = async () => {
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/execution", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scanId,
          candidateId,
          infraCostCents: Math.max(0, Math.round(infraCostUnits * 100)),
          adSpendCents: Math.max(0, Math.round(adSpendUnits * 100)),
          adClicks: Math.max(0, Math.round(adClicks)),
          usabilityUsersTested: Math.max(0, Math.round(usabilityUsersTested)),
          usabilityUsersPassed: Math.max(0, Math.round(usabilityUsersPassed)),
          scopeLocked,
          euGdprHosted,
          privacyTosPublished,
          dataDeletionTested,
          nonAdvisoryDisclaimer,
          telemetryInstrumented,
          day7ActivationPct: Math.max(0, Math.min(100, Math.round(day7ActivationPct))),
          medianTtfvHours: Math.max(0, Math.round(medianTtfvHours)),
          day30RetentionPct: Math.max(0, Math.min(100, Math.round(day30RetentionPct))),
          depositToPaidPct: Math.max(0, Math.min(100, Math.round(depositToPaidPct))),
          activePartnersCount: Math.max(0, Math.round(activePartnersCount)),
          asoPageCvrPct: Math.max(0, Math.min(100, Math.round(asoPageCvrPct))),
          asoTrialToPaidPct: Math.max(0, Math.min(100, Math.round(asoTrialToPaidPct))),
        }),
      });
      const json = (await res.json()) as { tracker?: ExecutionTrackerRow; error?: string };
      if (!res.ok || !json.tracker) {
        setStatusMsg(json.error || "Could not save. Please try again.");
        return;
      }
      onSaved?.(json.tracker);
      setStatusMsg("Saved.");
    } finally {
      setSaving(false);
    }
  };

  // ---------- derived step status ----------
  const cpcNum = Number(effectiveCpc);
  const adStatus: StepStatus = adSpendUnits > 0 && adClicks > 0 ? "done" : adSpendUnits > 0 || adClicks > 0 || infraCostUnits > 0 ? "started" : "todo";
  const mockupStatus: StepStatus = passedUsabilityGate ? "done" : usabilityUsersPassed > 0 ? "started" : "todo";

  const checklist = [
    { label: "Only 3 core features (the rest can wait)", val: scopeLocked, set: setScopeLocked },
    { label: "Data hosted in a compliant region", val: euGdprHosted, set: setEuGdprHosted },
    { label: "Privacy policy and terms published", val: privacyTosPublished, set: setPrivacyTosPublished },
    { label: "Users can delete their data", val: dataDeletionTested, set: setDataDeletionTested },
    { label: "'Not professional advice' disclaimer shown", val: nonAdvisoryDisclaimer, set: setNonAdvisoryDisclaimer },
    { label: "Usage and error tracking set up", val: telemetryInstrumented, set: setTelemetryInstrumented },
  ];
  const checklistDone = checklist.filter((c) => c.val).length;
  const launchStatus: StepStatus = passedComplianceChecklist ? "done" : checklistDone > 0 ? "started" : "todo";

  const retentionMet = day7ActivationPct >= 35 && medianTtfvHours > 0 && medianTtfvHours <= 24 && day30RetentionPct >= 45;
  const anyRetention = [day7ActivationPct, medianTtfvHours, day30RetentionPct, depositToPaidPct, activePartnersCount, asoPageCvrPct, asoTrialToPaidPct].some((v) => v > 0);
  const usersStatus: StepStatus = retentionMet ? "done" : anyRetention ? "started" : "todo";

  const steps = [adStatus, mockupStatus, launchStatus, usersStatus];
  const doneCount = steps.filter((s) => s === "done").length;
  const STEP_NAMES = ["Ad test", "Mockup test", "Launch checklist", "First users"];

  return (
    <div className="space-y-6">
      {/* Overview */}
      <Card className="gap-4 bg-gradient-to-br from-white to-slate-50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Rocket className="size-4 text-slate-500" aria-hidden="true" />
            Your launch plan
          </CardTitle>
          <CardDescription className="leading-relaxed">
            Four steps from a small ad test to real paying users. Fill in your numbers as you go — they are saved for this idea.
          </CardDescription>
          <CardAction>
            <span className="text-2xl font-semibold tabular-nums text-slate-900">
              {doneCount}
              <span className="text-sm font-medium text-slate-400">/4</span>
            </span>
          </CardAction>
        </CardHeader>
        <CardContent className="space-y-3">
          <Progress value={(doneCount / 4) * 100} indicatorClassName="bg-emerald-500" />
          <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {steps.map((st, i) => (
              <li
                key={STEP_NAMES[i]}
                className={cn(
                  "flex items-center gap-2 rounded-lg border px-3 py-2 text-xs",
                  st === "done" ? "border-emerald-200 bg-emerald-50 text-emerald-900" : st === "started" ? "border-amber-200 bg-amber-50/60 text-amber-900" : "border-slate-200 bg-white text-slate-600"
                )}
              >
                {st === "done" ? (
                  <CheckCircle2 className="size-4 shrink-0 text-emerald-600" aria-hidden="true" />
                ) : (
                  <span className="flex size-4 shrink-0 items-center justify-center rounded-full border border-current text-[9px] font-bold">{i + 1}</span>
                )}
                <span className="truncate font-medium">{STEP_NAMES[i]}</span>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

      {/* Steps timeline */}
      <ol className="relative space-y-5 before:absolute before:bottom-6 before:left-[17px] before:top-6 before:w-0.5 before:bg-slate-200 sm:before:left-[19px]">
        <StepCard
          n={1}
          icon={Megaphone}
          title="Run a 2-week ad test"
          status={adStatus}
          description={
            <>
              Spend about <strong className="text-slate-700">{recommendedBudgetLabel}</strong> on ads pointing to a simple page. Move on only if at least{" "}
              <strong className="text-slate-700">{isMobilePrimary ? "8%" : "5%"}</strong> of visitors sign up and some people pay a deposit or pre-order.
            </>
          }
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <NumberField label="Hosting & tools per month" prefix={currencySymbol} value={infraCostUnits} onChange={setInfraCostUnits} />
            <NumberField label="Ad spend in 2 weeks" prefix={currencySymbol} value={adSpendUnits} onChange={setAdSpendUnits} />
            <NumberField label="Ad clicks" value={adClicks} onChange={setAdClicks} />
          </div>
          <div className="flex flex-wrap items-center gap-3 rounded-lg bg-slate-50 px-4 py-3">
            <MousePointerClick className="size-4 text-slate-400" aria-hidden="true" />
            <span className="text-xs text-slate-600">Your cost per click</span>
            <span className="ml-auto text-lg font-semibold tabular-nums text-slate-900">
              {cpcNum > 0 ? `${currencySymbol}${effectiveCpc}` : "—"}
            </span>
          </div>
        </StepCard>

        <StepCard
          n={2}
          icon={Users}
          title="Test a mockup with 5 users"
          status={mockupStatus}
          description="Before writing code, show a clickable mockup. At least 4 of 5 people should finish the main task alone in under 3 minutes."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <NumberField label="People tested" max={50} value={usabilityUsersTested} onChange={setUsabilityUsersTested} hint="Test at least 5" />
            <NumberField label="Finished in under 3 min" max={50} value={usabilityUsersPassed} onChange={setUsabilityUsersPassed} />
          </div>
          <TargetMeter
            label="Finished the task"
            value={usabilityPct}
            display={`${usabilityPct}%`}
            target={80}
            targetLabel="80% or more, with 5+ people"
          />
        </StepCard>

        <StepCard
          n={3}
          icon={ShieldCheck}
          title="Ready to launch?"
          status={launchStatus}
          description={`Tick each item before you go live. ${checklistDone} of ${checklist.length} done.`}
        >
          <Progress value={(checklistDone / checklist.length) * 100} className="h-1.5" indicatorClassName="bg-emerald-500" />
          <ul className="grid gap-2 sm:grid-cols-2">
            {checklist.map((chk) => {
              const id = `chk-${candidateId}-${chk.label}`;
              return (
                <li key={chk.label}>
                  <Label
                    htmlFor={id}
                    className={cn(
                      "min-h-11 cursor-pointer rounded-lg border px-3 py-2.5 font-normal transition",
                      chk.val ? "border-emerald-200 bg-emerald-50/60 text-emerald-900" : "border-slate-200 hover:bg-slate-50"
                    )}
                  >
                    <Checkbox id={id} checked={chk.val} onCheckedChange={(v) => chk.set(v === true)} />
                    {chk.label}
                  </Label>
                </li>
              );
            })}
          </ul>
        </StepCard>

        <StepCard
          n={4}
          icon={Rocket}
          title="First users: do they stay?"
          status={usersStatus}
          description="After launch, check whether people get value quickly and keep coming back."
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <NumberField label="Active after 7 days" suffix="%" max={100} value={day7ActivationPct} onChange={setDay7ActivationPct} />
            <NumberField label="Hours until first value" suffix="h" value={medianTtfvHours} onChange={setMedianTtfvHours} />
            <NumberField label="Still using after 30 days" suffix="%" max={100} value={day30RetentionPct} onChange={setDay30RetentionPct} />
          </div>
          <div className="grid gap-4 rounded-lg border border-slate-100 bg-slate-50/60 p-4 sm:grid-cols-3">
            <TargetMeter label="Active after a week" value={day7ActivationPct} display={`${day7ActivationPct}%`} target={35} targetLabel="35–50%" />
            <TargetMeter label="Time to first value" value={medianTtfvHours} display={`${medianTtfvHours}h`} target={24} targetLabel="within a day" lowerIsBetter />
            <TargetMeter label="Still using after a month" value={day30RetentionPct} display={`${day30RetentionPct}%`} target={45} targetLabel="45% or more" />
          </div>

          <div className="space-y-3">
            <p className="text-xs font-semibold text-slate-900">Money & growth</p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <NumberField label="Deposits that became paid" suffix="%" max={100} value={depositToPaidPct} onChange={setDepositToPaidPct} />
              <NumberField label="Partners signed" value={activePartnersCount} onChange={setActivePartnersCount} hint="Aim for 3–5" />
              <NumberField label="Store visitors who install" suffix="%" max={100} value={asoPageCvrPct} onChange={setAsoPageCvrPct} hint="App store page" />
              <NumberField label="Installs that pay in 7 days" suffix="%" max={100} value={asoTrialToPaidPct} onChange={setAsoTrialToPaidPct} />
            </div>
          </div>
        </StepCard>
      </ol>

      {/* Save bar */}
      <div className="sticky bottom-3 z-10">
        <Card className="flex-row flex-wrap items-center justify-between gap-3 px-4 py-3 shadow-lg">
          <p className="text-xs text-slate-600" aria-live="polite">
            {statusMsg && statusMsg !== "Saved." ? (
              <span className="font-medium text-rose-700">{statusMsg}</span>
            ) : statusMsg ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                <CheckCircle2 className="size-4" aria-hidden="true" />
                {statusMsg}
              </span>
            ) : (
              "Your numbers are saved only when you press Save."
            )}
          </p>
          <Button disabled={saving} onClick={handleSave} className="min-h-11 w-full sm:w-auto">
            {saving ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Save aria-hidden="true" />}
            {saving ? "Saving..." : "Save progress"}
          </Button>
        </Card>
      </div>
    </div>
  );
}
