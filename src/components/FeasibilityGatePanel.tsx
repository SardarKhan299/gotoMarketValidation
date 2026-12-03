"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  HelpCircle,
  Loader2,
  RefreshCw,
  Save,
  ShieldAlert,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  ANDROID_MONETIZATION_SDKS,
  buildAndroidAlphabetSoupQueries,
  buildWebIntentPhrases,
  estimateIosCpiFromSuggestedBid,
  GATE_PLATFORMS,
  GATE_THRESHOLDS,
  type AndroidMonetizationSdk,
  type EngineGateComparison,
  type FeasibilityAutoSignals,
  type FeasibilityManualInputs,
  type GatePlatform,
  type IosAppSnapshot,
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

const DAY_MS = 86_400_000;

async function fetchItunesFromBrowser(
  keyword: string,
  countryIso2: string
): Promise<IosAppSnapshot[] | null> {
  const kw = keyword.trim();
  if (!kw) return null;
  const cc = (countryIso2 || "US").toLowerCase();
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(kw)}&country=${encodeURIComponent(cc)}&entity=software&limit=5`;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const json = (await res.json()) as {
      results?: Array<{
        trackName?: string;
        sellerName?: string;
        averageUserRating?: number;
        userRatingCount?: number;
        currentVersionReleaseDate?: string;
        formattedPrice?: string;
        trackViewUrl?: string;
      }>;
    };
    const nowMs = Date.now();
    return (json.results ?? [])
      .filter((r) => typeof r.trackName === "string" && r.trackName.trim())
      .slice(0, 5)
      .map((r) => {
        const rating =
          typeof r.averageUserRating === "number"
            ? Math.round(r.averageUserRating * 10) / 10
            : null;
        const updatedMs = r.currentVersionReleaseDate
          ? Date.parse(r.currentVersionReleaseDate)
          : NaN;
        const daysSinceUpdate = Number.isNaN(updatedMs)
          ? null
          : Math.max(0, Math.floor((nowMs - updatedMs) / DAY_MS));
        const isWeak =
          (rating !== null && rating < GATE_THRESHOLDS.iosMaxWeakRating) ||
          (daysSinceUpdate !== null && daysSinceUpdate >= GATE_THRESHOLDS.iosStaleDays);
        return {
          name: r.trackName!.trim().slice(0, 120),
          seller: r.sellerName?.trim().slice(0, 120) || null,
          rating,
          ratingCount: typeof r.userRatingCount === "number" ? r.userRatingCount : null,
          lastUpdatedIso: Number.isNaN(updatedMs) ? null : new Date(updatedMs).toISOString(),
          daysSinceUpdate,
          price: r.formattedPrice?.trim() || null,
          url:
            typeof r.trackViewUrl === "string" &&
            /^https:\/\/(apps|itunes)\.apple\.com\//i.test(r.trackViewUrl)
              ? r.trackViewUrl
              : null,
          isWeak,
        };
      });
  } catch {
    return null;
  }
}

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
            <Button
              key={opt.key}
              type="button"
              variant="ghost"
              size="sm"
              disabled={disabled}
              aria-pressed={active}
              onClick={() => onChange(opt.val)}
              className={`min-h-10 px-3 text-[11px] font-semibold ${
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
            </Button>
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
  const [copiedPhrase, setCopiedPhrase] = useState<string | null>(null);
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

  const countryIso2 = data?.autoSignals.countryIso2 ?? "US";
  const webIntentPhrases = useMemo(
    () => buildWebIntentPhrases(keyword || data?.targetKeyword || "", countryIso2),
    [keyword, data?.targetKeyword, countryIso2]
  );
  const androidAlphabetQueries = useMemo(
    () => buildAndroidAlphabetSoupQueries(keyword || data?.targetKeyword || "", countryIso2),
    [keyword, data?.targetKeyword, countryIso2]
  );
  const estimatedIosCpi = useMemo(
    () => estimateIosCpiFromSuggestedBid(manual.iosSuggestedBid),
    [manual.iosSuggestedBid]
  );

  const complaints = useMemo(() => {
    const saved = manual.iosTopComplaints ?? [];
    return [saved[0] ?? "", saved[1] ?? "", saved[2] ?? ""];
  }, [manual.iosTopComplaints]);

  const setComplaintAt = (index: number, val: string) => {
    const next = [...complaints];
    next[index] = val;
    setManual({ ...manual, iosTopComplaints: next });
  };

  const copyText = (text: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(text);
      setCopiedPhrase(text);
      setTimeout(() => setCopiedPhrase((cur) => (cur === text ? null : cur)), 1500);
    }
  };

  const submitUpdate = async (opts: {
    refreshAutoSignals?: boolean;
    nextPlatform?: GatePlatform;
  }) => {
    const isRefresh = Boolean(opts.refreshAutoSignals);
    if (isRefresh) setRefreshing(true);
    else setSaving(true);
    setErrMsg(null);
    setStatusMsg(null);

    try {
      const cleanedManual: FeasibilityManualInputs = {
        ...manual,
        iosTopComplaints: (manual.iosTopComplaints ?? [])
          .map((c) => c.trim())
          .filter(Boolean)
          .slice(0, 3),
        androidAutocompletePhrases: (manual.androidAutocompletePhrases ?? [])
          .map((p) => p.trim())
          .filter(Boolean)
          .slice(0, 12),
      };

      const res = await fetch(`/api/scans/${scanId}/feasibility`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          candidateId,
          platform: opts.nextPlatform ?? platform,
          targetKeyword: keyword.trim() || undefined,
          manualInputs: cleanedManual,
          refreshAutoSignals: isRefresh,
        }),
      });
      let json = (await res.json()) as {
        feasibility?: FeasibilityCandidatePayload;
        error?: string;
      };
      if (!res.ok || !json.feasibility) {
        throw new Error(json.error || "Failed to save feasibility verification");
      }

      // Browser-assisted iTunes Search fallback when Cloudflare Workers receives HTTP 429
      let usedBrowserFallback = false;
      if (
        isRefresh &&
        json.feasibility.autoSignals.iosLookupStatus === "failed"
      ) {
        const browserApps = await fetchItunesFromBrowser(
          keyword.trim() || json.feasibility.targetKeyword,
          json.feasibility.autoSignals.countryIso2
        );
        if (browserApps && browserApps.length > 0) {
          const fallbackRes = await fetch(`/api/scans/${scanId}/feasibility`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              candidateId,
              platform: opts.nextPlatform ?? platform,
              targetKeyword: keyword.trim() || undefined,
              manualInputs: cleanedManual,
              clientIosApps: browserApps,
            }),
          });
          const fallbackJson = (await fallbackRes.json()) as {
            feasibility?: FeasibilityCandidatePayload;
          };
          if (fallbackRes.ok && fallbackJson.feasibility) {
            json = fallbackJson;
            usedBrowserFallback = true;
          }
        }
      }

      setData(json.feasibility!);
      setPlatform(json.feasibility!.platform);
      setKeyword(json.feasibility!.targetKeyword);
      setManual(json.feasibility!.manualInputs ?? {});
      onUpdated?.(json.feasibility!);
      setStatusMsg(
        usedBrowserFallback
          ? "Live iTunes Search API snapshot loaded via browser fallback & saved."
          : isRefresh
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
      <Card className="gap-0 rounded-lg bg-slate-50 p-5 text-xs text-slate-600 shadow-none">
        Loading quick check...
      </Card>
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
      {/* Scorecard: 4 quick checks, plain language first */}
      <Card className={`gap-0 p-4 shadow-none ${toneClass}`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              {comparison.tone === "positive" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
              ) : comparison.tone === "negative" ? (
                <ShieldAlert className="h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              )}
              Can this idea work? {gate.passCount} of 4 checks passed
            </h3>
            <p className="text-xs leading-relaxed opacity-90">
              An idea needs 3 of 4 to pass. {comparison.recommendation}
            </p>
          </div>
          <Badge variant="outline" className="border-current/20 bg-white/70 px-2.5 py-1 font-semibold text-inherit" title={comparison.headline}>
            {gate.verdictLabel}
          </Badge>
        </div>
        <div className="mt-3 flex gap-1" aria-hidden="true">
          {gate.checks.map((chk) => (
            <span
              key={chk.key}
              className={`h-1.5 flex-1 rounded-full ${chk.status === "pass" ? "bg-emerald-500" : chk.status === "fail" ? "bg-rose-500" : "bg-white/80"}`}
            />
          ))}
        </div>
      </Card>

      <ul className="grid gap-3 sm:grid-cols-2">
        {gate.checks.map((chk) => {
          const status =
            chk.status === "pass"
              ? { label: "Passed", cls: "border-emerald-200 bg-emerald-50 text-emerald-800", Icon: CheckCircle2 }
              : chk.status === "fail"
                ? { label: "Failed", cls: "border-rose-200 bg-rose-50 text-rose-800", Icon: XCircle }
                : { label: "Not checked yet", cls: "border-slate-200 bg-slate-50 text-slate-600", Icon: HelpCircle };
          return (
            <li key={chk.key}>
              <Card className="h-full gap-0 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="text-sm font-semibold text-slate-900">{chk.title}</div>
                <Badge variant="outline" className={`font-semibold ${status.cls}`}>
                  <status.Icon className="h-3 w-3" aria-hidden="true" />
                  {status.label}
                </Badge>
              </div>
              <p className="mt-1 text-[11px] text-slate-500">Pass if: {chk.threshold}</p>
              <p className="mt-2 text-xs leading-relaxed text-slate-700">{chk.evidence}</p>
              {chk.source !== "none" && (
                <p className="mt-2 text-[10px] uppercase tracking-wide text-slate-400">
                  Source: {chk.source === "auto" ? "automatic" : chk.source}
                </p>
              )}
              {chk.warning && (
                <p className="mt-1.5 rounded bg-amber-50 px-2 py-1 text-[11px] text-amber-900">{chk.warning}</p>
              )}
              </Card>
            </li>
          );
        })}
      </ul>

      <div className="border-t border-slate-200 pt-5">
        <h3 className="text-sm font-semibold text-slate-900">1. Look it up (free)</h3>
        <p className="text-xs text-slate-500">Pick the platform and keyword, then open the free tools below to check real demand.</p>
      </div>

      {/* Platform Switcher & Target Keyword + Refresh Auto Signals */}
      <Card className="gap-3 p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Platform
            </div>
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              {GATE_PLATFORMS.map((p) => (
                <Button
                  key={p}
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={readOnly || saving || refreshing}
                  aria-pressed={platform === p}
                  onClick={() => {
                    setPlatform(p);
                    if (!readOnly) void submitUpdate({ nextPlatform: p });
                  }}
                  className={`min-h-10 px-3 text-xs font-semibold ${
                    platform === p
                      ? "bg-slate-900 text-white hover:bg-slate-900 hover:text-white"
                      : "text-slate-700 hover:bg-white"
                  }`}
                >
                  {p}
                </Button>
              ))}
            </div>
          </div>

          <div className="min-w-[220px] flex-1 space-y-1.5">
            <label
              htmlFor={`gate-kw-${candidateId}`}
              className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500"
            >
              Keyword people would search ({autoSignals.countryIso2})
            </label>
            <input
              id={`gate-kw-${candidateId}`}
              type="text"
              disabled={readOnly}
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="e.g. freelance invoice template"
              className="min-h-11 w-full rounded-lg border border-slate-200 shadow-xs bg-white px-3 text-xs text-slate-900 focus:border-blue-700 focus:outline-none disabled:bg-slate-50"
            />
          </div>

          {!readOnly && (
            <Button
              type="button"
              variant="outline"
              disabled={refreshing || saving}
              onClick={() => void submitUpdate({ refreshAutoSignals: true })}
              className="min-h-11 gap-1.5 px-3.5 text-xs font-semibold"
            >
              {refreshing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Refresh live data</span>
            </Button>
          )}
        </div>

        {/* Web Intent Phrases (template / calculator / generator / tracker) */}
        {platform === "Web / SaaS" && (
          <div className="border-t border-slate-100 pt-3">
            <div className="text-[11px] font-semibold text-slate-700">
              Search these on Google to see if people look for it
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {webIntentPhrases.map((item) => (
                <div
                  key={item.suffix}
                  className="inline-flex items-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50 text-[11px]"
                >
                  <a
                    href={item.googleUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-10 items-center gap-1 px-2.5 font-medium text-slate-800 hover:bg-blue-50 hover:text-blue-700"
                  >
                    <span>{item.phrase}</span>
                    <ExternalLink className="h-3 w-3 text-slate-400" aria-hidden="true" />
                  </a>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => copyText(item.phrase)}
                    title={`Copy "${item.phrase}" for Keyword Planner`}
                    aria-label={`Copy "${item.phrase}"`}
                    className="min-h-10 rounded-none border-l border-slate-200 px-2.5 text-slate-500 hover:bg-white"
                  >
                    {copiedPhrase === item.phrase ? (
                      <Check className="h-3 w-3 text-emerald-700" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3 w-3" aria-hidden="true" />
                    )}
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Android Alphabet-Soup Autocomplete Helper */}
        {platform === "Android" && (
          <div className="border-t border-slate-100 pt-3">
            <div className="text-[11px] font-semibold text-slate-700">
              Type these in Google Play search and see what it suggests
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {androidAlphabetQueries.map((item) => (
                <Button
                  key={item.label}
                  asChild
                  variant="outline"
                  size="sm"
                  className="min-h-10 gap-1 bg-slate-50 px-2.5 text-[11px] font-medium hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                >
                  <a href={item.playUrl} target="_blank" rel="noreferrer">
                    <span>{item.label}</span>
                    <ExternalLink className="h-3 w-3 text-slate-400" aria-hidden="true" />
                  </a>
                </Button>
              ))}
            </div>
          </div>
        )}
      </Card>

      {/* Live iTunes Search API Snapshot (when refreshed) */}
      {autoSignals.iosTopApps.length > 0 && (
        <Card className="gap-0 p-4">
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
                      <Badge variant={app.isWeak ? "success" : "secondary"} className="rounded text-[10px] font-semibold">
                        {app.isWeak ? "Weak incumbent" : "Healthy"}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Pre-Filled 1-Click Free Verification Tool Links */}
      <Card className="gap-0 p-4">
        <h3 className="text-xs font-semibold text-slate-900">
          Free tools ({platform} · {autoSignals.countryIso2})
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
              className="group block rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-blue-600/40"
            >
              <Card className="h-full gap-0 rounded-lg bg-slate-50/70 p-3 shadow-none transition group-hover:border-blue-300 group-hover:bg-blue-50/40">
                <div className="flex items-center justify-between gap-2 font-semibold text-slate-900 group-hover:text-blue-700">
                  <span>{link.tool}</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-blue-700" aria-hidden="true" />
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-slate-700">{link.label}</div>
                <p className="mt-1 text-[11px] leading-snug text-slate-600">{link.note}</p>
              </Card>
            </a>
          ))}
        </div>
      </Card>

      {/* Human Verification Inputs (Persisted to D1) */}
      <Card className="gap-0 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold text-slate-900">
              2. Record what you found
            </h3>
            <p className="text-[11px] text-slate-600">
              Answer what you saw in the tools above. Your answers replace the automatic guesses and are included in the CSV.
            </p>
          </div>
          {readOnly && (
            <Badge variant="secondary" className="rounded text-[10px] font-semibold text-slate-600">
              Read-only view
            </Badge>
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
                  className="min-h-11 w-full rounded-lg border border-slate-200 shadow-xs px-3 font-mono text-xs disabled:bg-slate-50"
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
                  className="min-h-11 w-full rounded-lg border border-slate-200 shadow-xs px-3 font-mono text-xs disabled:bg-slate-50"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-700">
                  Similarweb #1 Site Total Monthly Visits
                </label>
                <input
                  type="number"
                  min={0}
                  disabled={readOnly}
                  value={manual.webSimilarwebMonthlyVisits ?? ""}
                  onChange={(e) =>
                    setManual({
                      ...manual,
                      webSimilarwebMonthlyVisits:
                        e.target.value === "" ? null : Number(e.target.value),
                    })
                  }
                  placeholder="e.g. 85000"
                  className="min-h-11 w-full rounded-lg border border-slate-200 shadow-xs px-3 font-mono text-xs disabled:bg-slate-50"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-700">
                  Similarweb #1 Bounce Rate % (target &lt; 40%)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    max={100}
                    disabled={readOnly}
                    value={manual.webSimilarwebBounceRatePct ?? ""}
                    onChange={(e) =>
                      setManual({
                        ...manual,
                        webSimilarwebBounceRatePct:
                          e.target.value === "" ? null : Number(e.target.value),
                      })
                    }
                    placeholder="e.g. 34"
                    className="min-h-11 w-full rounded-lg border border-slate-200 shadow-xs px-3 font-mono text-xs disabled:bg-slate-50"
                  />
                  {typeof manual.webSimilarwebBounceRatePct === "number" && (
                    <span
                      className={`shrink-0 rounded px-2 py-1 font-mono text-[10px] font-bold ${
                        manual.webSimilarwebBounceRatePct < GATE_THRESHOLDS.webMaxGoodBounceRatePct
                          ? "bg-emerald-50 text-emerald-800"
                          : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      {manual.webSimilarwebBounceRatePct < GATE_THRESHOLDS.webMaxGoodBounceRatePct
                        ? "< 40% Good"
                        : "≥ 40% High"}
                    </span>
                  )}
                </div>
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
                  Apple Search Ads Popularity (0–100; sweet spot 35–65)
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
                  className="min-h-11 w-full rounded-lg border border-slate-200 shadow-xs px-3 font-mono text-xs disabled:bg-slate-50"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-700">
                  Apple Search Ads Suggested Bid (USD) → Auto CPI = Bid × 2
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="0.05"
                    min={0}
                    disabled={readOnly}
                    value={manual.iosSuggestedBid ?? ""}
                    onChange={(e) =>
                      setManual({
                        ...manual,
                        iosSuggestedBid: e.target.value === "" ? null : Number(e.target.value),
                      })
                    }
                    placeholder="e.g. 1.25"
                    className="min-h-11 w-full rounded-lg border border-slate-200 shadow-xs px-3 font-mono text-xs disabled:bg-slate-50"
                  />
                  {estimatedIosCpi !== null && (
                    <span className="shrink-0 rounded border border-blue-200 bg-blue-50 px-2.5 py-1.5 font-mono text-[11px] font-bold text-blue-900">
                      Est. CPI: ${estimatedIosCpi.toFixed(2)}
                    </span>
                  )}
                </div>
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
                  className="min-h-11 w-full rounded-lg border border-slate-200 shadow-xs px-3 font-mono text-xs disabled:bg-slate-50"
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

              {/* Structured Top 3 Recurring 1-Star / 2-Star Complaints (MVP Feature List) */}
              <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3 sm:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] font-semibold text-slate-800">
                    Top 3 Recurring 1★–2★ Complaints (Your MVP Feature List)
                  </div>
                  {!readOnly && autoSignals.topComplaintSamples.length > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setManual({
                          ...manual,
                          iosTopComplaints: autoSignals.topComplaintSamples.slice(0, 3),
                        })
                      }
                      className="min-h-10 gap-1 whitespace-normal text-[10px] font-semibold text-slate-700"
                    >
                      <Sparkles className="h-3 w-3 text-blue-700" aria-hidden="true" />
                      <span>Pre-fill from harvested reviews ({autoSignals.topComplaintSamples.length})</span>
                    </Button>
                  )}
                </div>
                <div className="grid gap-2">
                  {[0, 1, 2].map((i) => (
                    <input
                      key={i}
                      type="text"
                      disabled={readOnly}
                      value={complaints[i]}
                      onChange={(e) => setComplaintAt(i, e.target.value)}
                      placeholder={
                        i === 0
                          ? 'Complaint #1 (e.g. "Crashes when exporting PDF invoice")'
                          : i === 1
                            ? 'Complaint #2 (e.g. "Too complicated to set up recurring billing")'
                            : 'Complaint #3 (e.g. "Hidden paywall after entering data")'
                      }
                      className="min-h-10 w-full rounded-lg border border-slate-200 shadow-xs bg-white px-3 text-xs text-slate-900 disabled:bg-slate-100"
                    />
                  ))}
                </div>
              </div>
            </>
          )}

          {platform === "Android" && (
            <>
              <div className="space-y-1 sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-700">
                  Discovered Play Store Autocomplete Phrases (comma-separated)
                </label>
                <input
                  type="text"
                  disabled={readOnly}
                  value={(manual.androidAutocompletePhrases ?? []).join(", ")}
                  onChange={(e) =>
                    setManual({
                      ...manual,
                      androidAutocompletePhrases: e.target.value
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  placeholder="e.g. track freelance invoices, make vat receipt, invoice tracker offline"
                  className="min-h-11 w-full rounded-lg border border-slate-200 shadow-xs px-3 text-xs disabled:bg-slate-50"
                />
              </div>
              <TriStateToggle
                label="Play Store autocomplete hit + rising 12-mo Google Trends?"
                value={manual.androidRisingTrend}
                disabled={readOnly}
                onChange={(v) => setManual({ ...manual, androidRisingTrend: v })}
              />
              <TriStateToggle
                label="Top Play apps omit target phrase in title / short description (ASO gap)?"
                value={manual.androidAsoTitleGap}
                disabled={readOnly}
                onChange={(v) => setManual({ ...manual, androidAsoTitleGap: v })}
              />
              <TriStateToggle
                label="New apps (< 6 mos) hitting 10,000+ downloads on AppBrain?"
                value={manual.androidNewAppVelocity}
                disabled={readOnly}
                onChange={(v) => setManual({ ...manual, androidNewAppVelocity: v })}
              />
              <TriStateToggle
                label="Clear advantage (simpler, faster, or better localized)?"
                value={manual.androidClearAdvantage}
                disabled={readOnly}
                onChange={(v) => setManual({ ...manual, androidClearAdvantage: v })}
              />
              <div className="space-y-1.5 sm:col-span-2">
                <div className="text-[11px] font-semibold text-slate-700">
                  Competitor Monetization / UA SDKs Observed on AppBrain
                </div>
                <div className="flex flex-wrap gap-2">
                  {ANDROID_MONETIZATION_SDKS.map((sdk) => {
                    const active = (manual.androidMonetizationSdks ?? []).includes(sdk);
                    return (
                      <Button
                        key={sdk}
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={readOnly}
                        aria-pressed={active}
                        onClick={() => toggleSdk(sdk)}
                        className={`min-h-10 px-3 text-[11px] font-semibold ${
                          active
                            ? "border-slate-900 bg-slate-900 text-white hover:bg-slate-800 hover:text-white"
                            : "bg-slate-50 text-slate-700 hover:bg-white"
                        }`}
                      >
                        {SDK_LABELS[sdk]}
                      </Button>
                    );
                  })}
                </div>
              </div>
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
              className="w-full rounded-lg border border-slate-200 shadow-xs p-2.5 text-xs text-slate-900 focus:border-blue-700 focus:outline-none disabled:bg-slate-50"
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
            <Button
              type="button"
              disabled={saving || refreshing}
              onClick={() => void submitUpdate({ refreshAutoSignals: false })}
              className="min-h-11 gap-1.5 text-xs font-semibold"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Save my findings</span>
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}
