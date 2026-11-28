"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  Loader2,
  RefreshCw,
  Save,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import {
  ANDROID_MONETIZATION_SDKS,
  GATE_PLATFORMS,
  type AndroidMonetizationSdk,
  type EngineGateComparison,
  type FeasibilityAutoSignals,
  type FeasibilityManualInputs,
  type GatePlatform,
  type VerificationLink,
  type ZeroCostGateResult,
} from "@/lib/feasibility/zeroCostGate";

export interface FeasibilityCandidatePayload {
  candidateId: string;
  platform: GatePlatform;
  targetKeyword: string;
  autoSignals: FeasibilityAutoSignals;
  manualInputs: FeasibilityManualInputs;
  gate: ZeroCostGateResult;
  comparison: EngineGateComparison;
  verificationLinks: VerificationLink[];
  autoRefreshedAt: string | null;
  updatedAt: string | null;
}

interface FeasibilityGatePanelProps {
  scanId: string;
  candidateId: string;
  initialData?: FeasibilityCandidatePayload | null;
  readOnly?: boolean;
  onUpdated?: (next: FeasibilityCandidatePayload) => void;
}

const SDK_LABELS: Record<AndroidMonetizationSdk, string> = {
  admob: "AdMob (Ads)",
  applovin: "AppLovin (Ads)",
  revenuecat: "RevenueCat (Subs)",
  play_billing: "Play Billing (Subs)",
  appsflyer: "AppsFlyer (Paid UA)",
  facebook: "Facebook SDK (Paid UA)",
};

function TriStateToggle({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: boolean | null | undefined;
  disabled?: boolean;
  onChange: (next: boolean | null) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="text-[11px] font-semibold text-slate-700">{label}</div>
      <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px]">
        {(
          [
            { key: "yes", label: "Yes", val: true },
            { key: "no", label: "No", val: false },
            { key: "unset", label: "Unset", val: null },
          ] as const
        ).map((opt) => {
          const active = (value ?? null) === opt.val;
          return (
            <button
              key={opt.key}
              type="button"
              disabled={disabled}
              aria-pressed={active}
              onClick={() => onChange(opt.val)}
              className={`min-h-[36px] rounded-md px-3 font-semibold transition disabled:opacity-50 ${
                active
                  ? opt.val === true
                    ? "bg-emerald-700 text-white"
                    : opt.val === false
                      ? "bg-rose-700 text-white"
                      : "bg-slate-900 text-white"
                  : "text-slate-700 hover:bg-white"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function FeasibilityGatePanel({
  scanId,
  candidateId,
  initialData,
  readOnly = false,
  onUpdated,
}: FeasibilityGatePanelProps) {
  const [data, setData] = useState<FeasibilityCandidatePayload | null>(initialData ?? null);
  const [platform, setPlatform] = useState<GatePlatform>(initialData?.platform ?? "Web / SaaS");
  const [keyword, setKeyword] = useState<string>(initialData?.targetKeyword ?? "");
  const [manual, setManual] = useState<FeasibilityManualInputs>(initialData?.manualInputs ?? {});
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialData) {
      setData(initialData);
      setPlatform(initialData.platform);
      setKeyword(initialData.targetKeyword);
      setManual(initialData.manualInputs ?? {});
    }
  }, [initialData, candidateId]);

  const submitUpdate = async (opts: { refreshAutoSignals?: boolean; nextPlatform?: GatePlatform }) => {
    const isRefresh = Boolean(opts.refreshAutoSignals);
    if (isRefresh) setRefreshing(true);
    else setSaving(true);
    setErrMsg(null);
    setStatusMsg(null);

    try {
      const res = await fetch(`/api/scans/${scanId}/feasibility`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          candidateId,
          platform: opts.nextPlatform ?? platform,
          targetKeyword: keyword.trim() || undefined,
          manualInputs: manual,
          refreshAutoSignals: isRefresh,
        }),
      });
      const json = (await res.json()) as {
        feasibility?: FeasibilityCandidatePayload;
        error?: string;
      };
      if (!res.ok || !json.feasibility) {
        throw new Error(json.error || "Failed to save feasibility verification");
      }
      setData(json.feasibility);
      setPlatform(json.feasibility.platform);
      setKeyword(json.feasibility.targetKeyword);
      setManual(json.feasibility.manualInputs ?? {});
      onUpdated?.(json.feasibility);
      setStatusMsg(
        isRefresh
          ? "Live iTunes Search API & harvested proxy signals refreshed."
          : "Zero-Cost 3-of-4 Gate saved to workspace."
      );
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : "Failed to update feasibility gate");
    } finally {
      setSaving(false);
      setRefreshing(false);
    }
  };

  if (!data) {
    return (
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-5 text-xs text-slate-600">
        Loading Zero-Cost 3-of-4 Feasibility Gate...
      </div>
    );
  }

  const { gate, comparison, autoSignals, verificationLinks } = data;
  const toneClass =
    comparison.tone === "positive"
      ? "border-emerald-200 bg-emerald-50 text-emerald-950"
      : comparison.tone === "negative"
        ? "border-rose-200 bg-rose-50 text-rose-950"
        : comparison.tone === "caution"
          ? "border-amber-200 bg-amber-50 text-amber-950"
          : "border-slate-200 bg-slate-50 text-slate-900";

  const toggleSdk = (sdk: AndroidMonetizationSdk) => {
    const current = Array.isArray(manual.androidMonetizationSdks)
      ? manual.androidMonetizationSdks
      : [];
    const next = current.includes(sdk)
      ? current.filter((s) => s !== sdk)
      : [...current, sdk];
    setManual({ ...manual, androidMonetizationSdks: next });
  };

  return (
    <div className="space-y-6">
      {/* Side-by-Side Agreement Banner: Engine v1.0.0 vs Zero-Cost 3/4 Gate */}
      <div className={`rounded-xl border p-4 ${toneClass}`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold">
              {comparison.tone === "positive" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
              ) : comparison.tone === "negative" ? (
                <ShieldAlert className="h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              )}
              <span>{comparison.headline}</span>
            </div>
            <p className="text-xs leading-relaxed opacity-90">{comparison.recommendation}</p>
          </div>
          <span className="rounded-md border border-current/20 bg-white/70 px-2.5 py-1 font-mono text-[11px] font-semibold">
            {gate.verdictLabel}
          </span>
        </div>
      </div>

      {/* Platform Switcher & Target Keyword + Refresh Auto Signals */}
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Target Platform Gate
          </div>
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            {GATE_PLATFORMS.map((p) => (
              <button
                key={p}
                type="button"
                disabled={readOnly || saving || refreshing}
                aria-pressed={platform === p}
                onClick={() => {
                  setPlatform(p);
                  if (!readOnly) void submitUpdate({ nextPlatform: p });
                }}
                className={`min-h-[40px] rounded-md px-3 text-xs font-semibold transition ${
                  platform === p
                    ? "bg-slate-900 text-white"
                    : "text-slate-700 hover:bg-white"
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <div className="min-w-[220px] flex-1 space-y-1.5">
          <label
            htmlFor={`gate-kw-${candidateId}`}
            className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500"
          >
            Verification Keyword ({autoSignals.countryIso2})
          </label>
          <input
            id={`gate-kw-${candidateId}`}
            type="text"
            disabled={readOnly}
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="e.g. freelance invoice template"
            className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-blue-700 focus:outline-none disabled:bg-slate-50"
          />
        </div>

        {!readOnly && (
          <button
            type="button"
            disabled={refreshing || saving}
            onClick={() => void submitUpdate({ refreshAutoSignals: true })}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 disabled:opacity-60"
          >
            {refreshing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Refresh iTunes &amp; Proxy Signals</span>
          </button>
        )}
      </div>

      {/* The 4 Zero-Cost Gate Checks */}
      <div className="grid gap-3 sm:grid-cols-2">
        {gate.checks.map((chk, idx) => {
          const badgeCls =
            chk.status === "pass"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : chk.status === "fail"
                ? "border-rose-200 bg-rose-50 text-rose-800"
                : "border-slate-200 bg-slate-100 text-slate-700";
          return (
            <div
              key={chk.key}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="font-semibold text-slate-900">
                  {idx + 1}. {chk.title}
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${badgeCls}`}
                >
                  {chk.status === "pass" ? (
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  ) : chk.status === "fail" ? (
                    <XCircle className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <HelpCircle className="h-3 w-3" aria-hidden="true" />
                  )}
                  {chk.status}
                  {chk.source !== "none" ? ` · ${chk.source}` : ""}
                </span>
              </div>
              <div className="mt-1 text-[11px] font-medium text-slate-500">{chk.threshold}</div>
              <p className="mt-2 text-xs leading-relaxed text-slate-700">{chk.evidence}</p>
              {chk.warning && (
                <p className="mt-1.5 rounded bg-amber-50 px-2 py-1 text-[11px] text-amber-900">
                  {chk.warning}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* Live iTunes Search API Snapshot (when refreshed) */}
      {autoSignals.iosTopApps.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-slate-900">
              iTunes Search API Snapshot ({autoSignals.countryIso2}) — &lt; 3.8★ or 365+ Days Stale Check
            </h3>
            {data.autoRefreshedAt && (
              <span className="font-mono text-[10px] text-slate-500">
                Refreshed {data.autoRefreshedAt.slice(0, 16).replace("T", " ")} UTC
              </span>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2">App</th>
                  <th className="px-3 py-2">Rating</th>
                  <th className="px-3 py-2">Days Since Update</th>
                  <th className="px-3 py-2">Price</th>
                  <th className="px-3 py-2">Signal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {autoSignals.iosTopApps.map((app) => (
                  <tr key={`${app.name}-${app.seller ?? ""}`}>
                    <td className="px-3 py-2 font-medium text-slate-900">
                      {app.url ? (
                        <a
                          href={app.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-blue-700 hover:underline"
                        >
                          {app.name}
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      ) : (
                        app.name
                      )}
                    </td>
                    <td className="px-3 py-2 font-mono">
                      {app.rating !== null ? `${app.rating}★ (${app.ratingCount ?? 0})` : "—"}
                    </td>
                    <td className="px-3 py-2 font-mono">
                      {app.daysSinceUpdate !== null ? `${app.daysSinceUpdate}d` : "—"}
                    </td>
                    <td className="px-3 py-2 font-mono">{app.price ?? "—"}</td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                          app.isWeak
                            ? "bg-emerald-50 text-emerald-800"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {app.isWeak ? "Weak incumbent" : "Healthy"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pre-Filled 1-Click Free Verification Tool Links */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <h3 className="text-xs font-semibold text-slate-900">
          1-Click Free Verification Tools ({platform} · {autoSignals.countryIso2})
        </h3>
        <p className="mt-0.5 text-[11px] text-slate-600">
          Open the free market-intelligence tools pre-filled for this keyword and country, then log the real numbers below.
        </p>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {verificationLinks.map((link) => (
            <a
              key={link.id}
              href={link.url}
              target="_blank"
              rel="noreferrer"
              className="group flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50/70 p-3 transition hover:border-blue-300 hover:bg-blue-50/40"
            >
              <div>
                <div className="flex items-center justify-between gap-2 font-semibold text-slate-900 group-hover:text-blue-700">
                  <span>{link.tool}</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-blue-700" aria-hidden="true" />
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-slate-700">{link.label}</div>
                <p className="mt-1 text-[11px] leading-snug text-slate-600">{link.note}</p>
              </div>
            </a>
          ))}
        </div>
      </div>

      {/* Human Verification Inputs (Persisted to D1) */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold text-slate-900">
              Record Observed Verification Figures (User-Entered Proof)
            </h3>
            <p className="text-[11px] text-slate-600">
              Manual observations override auto proxies without changing the engine&apos;s v1.0.0 deterministic score.
            </p>
          </div>
          {readOnly && (
            <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
              Read-only view
            </span>
          )}
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {platform === "Web / SaaS" && (
            <>
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-700">
                  Google Keyword Planner Monthly Searches (target ≥ 2,000)
                </label>
                <input
                  type="number"
                  min={0}
                  disabled={readOnly}
                  value={manual.webMonthlySearches ?? ""}
                  onChange={(e) =>
                    setManual({
                      ...manual,
                      webMonthlySearches: e.target.value === "" ? null : Number(e.target.value),
                    })
                  }
                  placeholder="e.g. 3400"
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 font-mono text-xs disabled:bg-slate-50"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-700">
                  Top-of-Page CPC Bid in USD (target ≥ $1.00)
                </label>
                <input
                  type="number"
                  step="0.05"
                  min={0}
                  disabled={readOnly}
                  value={manual.webTopOfPageBid ?? ""}
                  onChange={(e) =>
                    setManual({
                      ...manual,
                      webTopOfPageBid: e.target.value === "" ? null : Number(e.target.value),
                    })
                  }
                  placeholder="e.g. 1.85"
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 font-mono text-xs disabled:bg-slate-50"
                />
              </div>
              <TriStateToggle
                label="Google Top 5 dominated by forums / outdated sites?"
                value={manual.webTop5WeakSupply}
                disabled={readOnly}
                onChange={(v) => setManual({ ...manual, webTop5WeakSupply: v })}
              />
              <TriStateToggle
                label="Competitor running same Meta ad for 60+ days?"
                value={manual.webMetaAd60Days}
                disabled={readOnly}
                onChange={(v) => setManual({ ...manual, webMetaAd60Days: v })}
              />
              <TriStateToggle
                label="Clear advantage (faster / cleaner than #1 site)?"
                value={manual.webClearAdvantage}
                disabled={readOnly}
                onChange={(v) => setManual({ ...manual, webClearAdvantage: v })}
              />
            </>
          )}

          {platform === "iOS" && (
            <>
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-700">
                  Apple Search Ads Popularity (0–100; target 35–65)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  disabled={readOnly}
                  value={manual.iosSearchPopularity ?? ""}
                  onChange={(e) =>
                    setManual({
                      ...manual,
                      iosSearchPopularity: e.target.value === "" ? null : Number(e.target.value),
                    })
                  }
                  placeholder="e.g. 48"
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 font-mono text-xs disabled:bg-slate-50"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-700">
                  Competitor Monthly IAP Price in USD (target ≥ $4.99)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  disabled={readOnly}
                  value={manual.iosIapMonthlyPrice ?? ""}
                  onChange={(e) =>
                    setManual({
                      ...manual,
                      iosIapMonthlyPrice: e.target.value === "" ? null : Number(e.target.value),
                    })
                  }
                  placeholder="e.g. 6.99"
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 font-mono text-xs disabled:bg-slate-50"
                />
              </div>
              <TriStateToggle
                label="Top 5 apps rated < 3.8★ or stale 1+ year?"
                value={manual.iosTopAppsWeak}
                disabled={readOnly}
                onChange={(v) => setManual({ ...manual, iosTopAppsWeak: v })}
              />
              <TriStateToggle
                label="Product fixes #1 complaint from 1★–2★ reviews?"
                value={manual.iosFixesTopComplaint}
                disabled={readOnly}
                onChange={(v) => setManual({ ...manual, iosFixesTopComplaint: v })}
              />
            </>
          )}

          {platform === "Android" && (
            <>
              <TriStateToggle
                label="Play Store autocomplete hit + rising 12-mo Google Trends?"
                value={manual.androidRisingTrend}
                disabled={readOnly}
                onChange={(v) => setManual({ ...manual, androidRisingTrend: v })}
              />
              <TriStateToggle
                label="New apps (< 6 mos) hitting 10,000+ downloads on AppBrain?"
                value={manual.androidNewAppVelocity}
                disabled={readOnly}
                onChange={(v) => setManual({ ...manual, androidNewAppVelocity: v })}
              />
              <div className="space-y-1.5 sm:col-span-2">
                <div className="text-[11px] font-semibold text-slate-700">
                  Competitor Monetization / UA SDKs Observed on AppBrain
                </div>
                <div className="flex flex-wrap gap-2">
                  {ANDROID_MONETIZATION_SDKS.map((sdk) => {
                    const active = (manual.androidMonetizationSdks ?? []).includes(sdk);
                    return (
                      <button
                        key={sdk}
                        type="button"
                        disabled={readOnly}
                        aria-pressed={active}
                        onClick={() => toggleSdk(sdk)}
                        className={`min-h-[38px] rounded-lg border px-3 text-[11px] font-semibold transition disabled:opacity-50 ${
                          active
                            ? "border-slate-900 bg-slate-900 text-white"
                            : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-white"
                        }`}
                      >
                        {SDK_LABELS[sdk]}
                      </button>
                    );
                  })}
                </div>
              </div>
              <TriStateToggle
                label="Clear advantage (simpler, faster, or better localized)?"
                value={manual.androidClearAdvantage}
                disabled={readOnly}
                onChange={(v) => setManual({ ...manual, androidClearAdvantage: v })}
              />
            </>
          )}

          <div className="space-y-1 sm:col-span-2">
            <label className="block text-[11px] font-semibold text-slate-700">
              Verification Notes (optional)
            </label>
            <textarea
              rows={2}
              disabled={readOnly}
              value={manual.notes ?? ""}
              onChange={(e) => setManual({ ...manual, notes: e.target.value })}
              placeholder="Log key observations (e.g. #1 competitor Similarweb bounce 34%, top 1-star complaint is PDF export crash)..."
              className="w-full rounded-lg border border-slate-300 p-2.5 text-xs text-slate-900 focus:border-blue-700 focus:outline-none disabled:bg-slate-50"
            />
          </div>
        </div>

        {errMsg && (
          <div role="alert" className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            {errMsg}
          </div>
        )}
        {statusMsg && (
          <div role="status" className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            {statusMsg}
          </div>
        )}

        {!readOnly && (
          <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              disabled={saving || refreshing}
              onClick={() => void submitUpdate({ refreshAutoSignals: false })}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Save 3-of-4 Gate Verification</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
