"use client";

import React, { useEffect, useState } from "react";
import type { ExecutionTrackerRow } from "@/db/schema";
import { CheckCircle2, Loader2, Save, ShieldCheck } from "lucide-react";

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
        setStatusMsg(json.error || "Failed to save Phase 5–6 metrics");
        return;
      }
      onSaved?.(json.tracker);
      setStatusMsg("Saved to Cloudflare D1 / SQLite.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 text-xs">
      {/* Section 10: 14-Day Paid Smoke-Test Budget Log */}
      <div className="rounded-lg border border-slate-200 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h3 className="font-semibold text-slate-900">
              Phase 5 · 14-Day Paid Smoke-Test Spend &amp; CPC Log
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-600">
              Benchmark: {recommendedBudgetLabel} · Advance ONLY if Gate 2 signup is &gt;= {isMobilePrimary ? "8%" : "5%"} and deposits/pre-orders confirm LTV:CAC &gt;= 4:1.
            </p>
          </div>
          <span className="rounded bg-slate-100 px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-800">
            Observed CPC: {currencySymbol}{effectiveCpc}
          </span>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="text-[11px] font-medium text-slate-700">
              Infra &amp; API Spend ({currencySymbol}/mo)
            </span>
            <input
              type="number"
              min={0}
              value={infraCostUnits}
              onChange={(e) => setInfraCostUnits(Number(e.target.value) || 0)}
              className="mt-1 min-h-[38px] w-full rounded border border-slate-300 px-2.5 font-mono text-xs text-slate-900"
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-medium text-slate-700">
              14-Day Ad Spend ({currencySymbol})
            </span>
            <input
              type="number"
              min={0}
              value={adSpendUnits}
              onChange={(e) => setAdSpendUnits(Number(e.target.value) || 0)}
              className="mt-1 min-h-[38px] w-full rounded border border-slate-300 px-2.5 font-mono text-xs text-slate-900"
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-medium text-slate-700">Total Paid Clicks</span>
            <input
              type="number"
              min={0}
              value={adClicks}
              onChange={(e) => setAdClicks(Number(e.target.value) || 0)}
              className="mt-1 min-h-[38px] w-full rounded border border-slate-300 px-2.5 font-mono text-xs text-slate-900"
            />
          </label>
        </div>
      </div>

      {/* Section 12 Step 12 & Step 13 */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-200 p-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <span className="font-semibold text-slate-900">
              Step 12 · Pre-Code Prototype Usability Gate
            </span>
            <span
              className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                passedUsabilityGate
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-amber-200 bg-amber-50 text-amber-800"
              }`}
            >
              {usabilityPct}% ({usabilityUsersPassed}/{usabilityUsersTested} · Target &gt;=80%)
            </span>
          </div>
          <p className="mt-2 text-[11px] text-slate-600">
            Verify &gt;= 4 of 5 target users complete the 3-part MVP wireframe unassisted in &lt; 3 mins.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-[11px] font-medium text-slate-700">Users Tested</span>
              <input
                type="number"
                min={0}
                max={50}
                value={usabilityUsersTested}
                onChange={(e) => setUsabilityUsersTested(Number(e.target.value) || 0)}
                className="mt-1 min-h-[38px] w-full rounded border border-slate-300 px-2.5 font-mono text-xs text-slate-900"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-medium text-slate-700">Completed &lt;3m</span>
              <input
                type="number"
                min={0}
                max={50}
                value={usabilityUsersPassed}
                onChange={(e) => setUsabilityUsersPassed(Number(e.target.value) || 0)}
                className="mt-1 min-h-[38px] w-full rounded border border-slate-300 px-2.5 font-mono text-xs text-slate-900"
              />
            </label>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 p-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <span className="font-semibold text-slate-900">
              Step 13 · MVP Technical &amp; GDPR Readiness
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                passedComplianceChecklist
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-slate-200 bg-slate-50 text-slate-700"
              }`}
            >
              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
              {passedComplianceChecklist ? "READY" : "CHECKLIST"}
            </span>
          </div>
          <div className="mt-2.5 space-y-2 text-[11px]">
            {[
              { label: "Strict 3-Feature Scope Lock (defer v1.1 bloat)", val: scopeLocked, set: setScopeLocked },
              { label: "EU / Compliant Regional Database Hosting", val: euGdprHosted, set: setEuGdprHosted },
              { label: "Published Privacy Policy & Terms of Service", val: privacyTosPublished, set: setPrivacyTosPublished },
              { label: "1-Click GDPR User Data Deletion Verified", val: dataDeletionTested, set: setDataDeletionTested },
              { label: "Non-Advisory Disclaimer Shown in UI & PDF", val: nonAdvisoryDisclaimer, set: setNonAdvisoryDisclaimer },
              { label: "Activation & Error Telemetry Instrumented", val: telemetryInstrumented, set: setTelemetryInstrumented },
            ].map((chk) => (
              <label key={chk.label} className="flex cursor-pointer items-center gap-2 text-slate-800">
                <input
                  type="checkbox"
                  checked={chk.val}
                  onChange={(e) => chk.set(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 accent-emerald-600"
                />
                <span>{chk.label}</span>
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Section 12 Step 14: Post-Launch Activation, Retention & ASO */}
      <div className="rounded-lg border border-slate-200 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
          <span className="font-semibold text-slate-900">
            Step 14 · Beta Activation, Day-30 Retention &amp; Partner Rollout (Weeks 13–16)
          </span>
          <span className="font-mono text-[11px] text-slate-600">
            Targets: D7 35–50% · TTFV &lt;24h · D30 45–50%+ · Deposit-&gt;Paid &gt;=60% · 3–5 Partners
          </span>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-4">
          <label className="block">
            <span className="text-[11px] text-slate-700">Day-7 Activation (%)</span>
            <input
              type="number"
              min={0}
              max={100}
              value={day7ActivationPct}
              onChange={(e) => setDay7ActivationPct(Number(e.target.value) || 0)}
              className="mt-1 min-h-[38px] w-full rounded border border-slate-300 px-2.5 font-mono text-xs"
            />
          </label>
          <label className="block">
            <span className="text-[11px] text-slate-700">Median TTFV (hours)</span>
            <input
              type="number"
              min={0}
              value={medianTtfvHours}
              onChange={(e) => setMedianTtfvHours(Number(e.target.value) || 0)}
              className="mt-1 min-h-[38px] w-full rounded border border-slate-300 px-2.5 font-mono text-xs"
            />
          </label>
          <label className="block">
            <span className="text-[11px] text-slate-700">Day-30 Retention (%)</span>
            <input
              type="number"
              min={0}
              max={100}
              value={day30RetentionPct}
              onChange={(e) => setDay30RetentionPct(Number(e.target.value) || 0)}
              className="mt-1 min-h-[38px] w-full rounded border border-slate-300 px-2.5 font-mono text-xs"
            />
          </label>
          <label className="block">
            <span className="text-[11px] text-slate-700">Deposit-to-Paid (%)</span>
            <input
              type="number"
              min={0}
              max={100}
              value={depositToPaidPct}
              onChange={(e) => setDepositToPaidPct(Number(e.target.value) || 0)}
              className="mt-1 min-h-[38px] w-full rounded border border-slate-300 px-2.5 font-mono text-xs"
            />
          </label>
          <label className="block">
            <span className="text-[11px] text-slate-700">Active Partners (Target 3–5)</span>
            <input
              type="number"
              min={0}
              value={activePartnersCount}
              onChange={(e) => setActivePartnersCount(Number(e.target.value) || 0)}
              className="mt-1 min-h-[38px] w-full rounded border border-slate-300 px-2.5 font-mono text-xs"
            />
          </label>
          <label className="block">
            <span className="text-[11px] text-slate-700">ASO Store Page CVR (% · 30–35%)</span>
            <input
              type="number"
              min={0}
              max={100}
              value={asoPageCvrPct}
              onChange={(e) => setAsoPageCvrPct(Number(e.target.value) || 0)}
              className="mt-1 min-h-[38px] w-full rounded border border-slate-300 px-2.5 font-mono text-xs"
            />
          </label>
          <label className="block">
            <span className="text-[11px] text-slate-700">7-Day Install-to-Paid (% · 3–5%)</span>
            <input
              type="number"
              min={0}
              max={100}
              value={asoTrialToPaidPct}
              onChange={(e) => setAsoTrialToPaidPct(Number(e.target.value) || 0)}
              className="mt-1 min-h-[38px] w-full rounded border border-slate-300 px-2.5 font-mono text-xs"
            />
          </label>
          <div className="flex items-end">
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{saving ? "Saving..." : "Save Metrics"}</span>
            </button>
          </div>
        </div>

        {statusMsg && (
          <div className="mt-3 inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{statusMsg}</span>
          </div>
        )}
      </div>
    </div>
  );
}
