"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ALL_COUNTRY_LIST,
  COUNTRY_PACK_SEEDS,
  TIER1_COUNTRY_LIST,
  TIER2_COUNTRY_LIST,
  TIER3_COUNTRY_LIST,
  TIER4_COUNTRY_LIST,
} from "@/db/seedCountryPacks";
import {
  getMarketCostBenchmark,
  MARKET_COST_BENCHMARKS,
} from "@/lib/engine/marketingEconomics";
import { SHORT_CODE_TO_SEO_SLUG } from "@/lib/seo/siteConfig";
import { useI18n } from "@/lib/i18n/LanguageContext";
import {
  setActiveAnalyticsSection,
  trackAppEvent,
} from "@/components/AnalyticsTracker";
import {
  Activity,
  ArrowRight,
  BarChart3,
  Check,
  Clock,
  Globe,
  Loader2,
  Play,
} from "lucide-react";

type PlatformOption = "Web / SaaS" | "Android" | "iOS";
type MainWorkspaceTab = "launcher" | "history" | "benchmarks" | "analytics";
type InspectorTab = "costs" | "sources" | "scoring";

type AnalyticsRange = "24h" | "7d" | "30d" | "all";

interface AnalyticsReport {
  summary: {
    range?: AnalyticsRange;
    storageRowsCount?: number;
    totalRawEvents?: number;
    totalUniqueUsers: number;
    activeUsersLast5Min: number;
    totalPageViews: number;
    totalTimeSpentSeconds: number;
    avgSessionDurationSeconds: number;
    totalScansExecuted: number;
    totalValidationPages: number;
    totalWaitlistSignups: number;
    totalStripeDeposits: number;
  };
  adPerformance: Array<{
    utmSource: string;
    utmMedium: string;
    utmCampaign: string;
    visitors: number;
    pageViews: number;
    scansRun: number;
    signups: number;
    deposits: number;
    conversionRate: number;
    avgTimeSeconds: number;
  }>;
  timeBreakdown: Array<{
    route: string;
    section: string;
    users: number;
    views: number;
    totalSeconds: number;
    avgSecondsPerUser: number;
  }>;
  countryBreakdown?: Array<{
    countryCode: string;
    users: number;
    views: number;
    totalSeconds: number;
    avgSecondsPerUser: number;
    signups: number;
    deposits: number;
  }>;
  deviceBreakdown?: Array<{
    deviceType: string;
    users: number;
    views: number;
    totalSeconds: number;
    avgSecondsPerUser: number;
  }>;
  languageBreakdown?: Array<{
    uiLang: string;
    users: number;
    views: number;
  }>;
}

interface ScanSummary {
  id: string;
  countryCode: string;
  countryName: string;
  platformsJson: string;
  status: "running" | "completed" | "failed";
  totalCollected: number;
  createdAt: string;
}

export default function HomePage() {
  const router = useRouter();
  const { t } = useI18n();
  const [mainTab, setMainTab] = useState<MainWorkspaceTab>("launcher");
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("costs");

  const [selectedCountry, setSelectedCountry] = useState<string>("US");
  const [marketTierFilter, setMarketTierFilter] = useState<"all" | 1 | 2 | 3 | 4>("all");
  const [tier1QueueCodes, setTier1QueueCodes] = useState<string[]>([
    "US",
    "UK",
    "CA",
    "AU",
    "DE",
    "NL",
  ]);
  const visibleCountryList =
    marketTierFilter === 1
      ? TIER1_COUNTRY_LIST
      : marketTierFilter === 2
        ? TIER2_COUNTRY_LIST
        : marketTierFilter === 3
          ? TIER3_COUNTRY_LIST
          : marketTierFilter === 4
            ? TIER4_COUNTRY_LIST
            : ALL_COUNTRY_LIST;
  const [customTopic, setCustomTopic] = useState<string>("");
  const [selectedPlatforms, setSelectedPlatforms] = useState<PlatformOption[]>([
    "Web / SaaS",
    "Android",
    "iOS",
  ]);
  const [isScanning, setIsScanning] = useState(false);
  const [isAutoBatchScanning, setIsAutoBatchScanning] = useState(false);
  const [autoBatchResults, setAutoBatchResults] = useState<
    Array<{
      countryCode: string;
      countryName: string;
      scanId?: string;
      status: "pending" | "running" | "completed" | "failed";
      totalCollected: number;
      error?: string;
    }>
  >([]);
  const [scanStepText, setScanStepText] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [recentScans, setRecentScans] = useState<ScanSummary[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [analytics, setAnalytics] = useState<AnalyticsReport | null>(null);
  const [analyticsRange, setAnalyticsRange] = useState<AnalyticsRange>("all");
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);

  const activePack = COUNTRY_PACK_SEEDS[selectedCountry] ?? COUNTRY_PACK_SEEDS.US;
  const activeMarketCost = getMarketCostBenchmark(activePack.code);

  const fetchAnalytics = async (rangeOverride?: AnalyticsRange) => {
    const activeRange = rangeOverride ?? analyticsRange;
    setLoadingAnalytics(true);
    try {
      const res = await fetch(`/api/analytics?range=${activeRange}`);
      if (res.ok) {
        const json = (await res.json()) as AnalyticsReport;
        setAnalytics(json);
      }
    } catch {
      // Ignore
    } finally {
      setLoadingAnalytics(false);
    }
  };

  useEffect(() => {
    async function loadScans() {
      try {
        const res = await fetch("/api/scans");
        if (res.ok) {
          const data = (await res.json()) as { scans?: ScanSummary[] };
          setRecentScans(data.scans ?? []);
        }
      } catch {
        // Ignore initial load error
      } finally {
        setLoadingHistory(false);
      }
    }
    loadScans();
    fetchAnalytics();
    const paramCountry = new URLSearchParams(window.location.search)
      .get("country")
      ?.trim()
      .toUpperCase();
    if (paramCountry && COUNTRY_PACK_SEEDS[paramCountry]) {
      setSelectedCountry(paramCountry);
      setMainTab("launcher");
      setTier1QueueCodes((prev) => (prev.length <= 1 ? [paramCountry] : prev));
    }
  }, []);

  const togglePlatform = (platform: PlatformOption) => {
    setSelectedPlatforms((prev) => {
      if (prev.includes(platform)) {
        if (prev.length === 1) return prev;
        return prev.filter((p) => p !== platform);
      }
      return [...prev, platform];
    });
  };

  const selectAllPlatforms = () => {
    setSelectedPlatforms(["Web / SaaS", "Android", "iOS"]);
  };

  const selectTargetMarket = (code: string) => {
    setSelectedCountry(code);
    setTier1QueueCodes((prev) => (prev.length <= 1 ? [code] : prev));
  };

  const toggleTier1QueueCode = (code: string) => {
    const isChecked = tier1QueueCodes.includes(code);
    if (!isChecked) {
      setTier1QueueCodes((prev) => [...prev, code]);
      setSelectedCountry(code);
    } else {
      const remaining = tier1QueueCodes.filter((c) => c !== code);
      setTier1QueueCodes(remaining);
      if (selectedCountry === code && remaining.length > 0) {
        setSelectedCountry(remaining[remaining.length - 1]);
      }
    }
  };

  const handleLaunchScan = async () => {
    setIsScanning(true);
    setErrorMsg(null);
    setScanStepText(`Live-searching ${activePack.name} (${activePack.code})...`);

    try {
      const res = await fetch("/api/scans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          countryCode: selectedCountry,
          platforms: selectedPlatforms,
          ...(customTopic.trim() ? { customTopic: customTopic.trim() } : {}),
        }),
      });
      const data = (await res.json()) as {
        scanId?: string;
        error?: string;
        details?: string;
      };
      if (!res.ok || !data.scanId) {
        throw new Error(data.details || data.error || "Failed to execute live scan");
      }

      await trackAppEvent({
        route: "/",
        section: `scan:${selectedCountry}`,
        eventType: "scan_run",
      });
      router.push(`/results/${data.scanId}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
      setIsScanning(false);
    }
  };

  const handleAutoTier1Scan = async () => {
    if (tier1QueueCodes.length === 0) return;
    setIsAutoBatchScanning(true);
    setErrorMsg(null);

    const initialRows = tier1QueueCodes.map((code) => ({
      countryCode: code,
      countryName: COUNTRY_PACK_SEEDS[code]?.name ?? code,
      status: "pending" as const,
      totalCollected: 0,
    }));
    setAutoBatchResults(initialRows);

    for (let i = 0; i < tier1QueueCodes.length; i++) {
      const code = tier1QueueCodes[i];
      const name = COUNTRY_PACK_SEEDS[code]?.name ?? code;
      const tierLabel = `Tier-${COUNTRY_PACK_SEEDS[code]?.tier ?? 1}`;
      setScanStepText(`Auto-scanning ${tierLabel} (${i + 1}/${tier1QueueCodes.length}): ${name} (${code})...`);
      setAutoBatchResults((prev) =>
        prev.map((row) =>
          row.countryCode === code ? { ...row, status: "running" } : row
        )
      );

      try {
        const res = await fetch("/api/scans", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            countryCode: code,
            platforms: selectedPlatforms,
            ...(customTopic.trim() ? { customTopic: customTopic.trim() } : {}),
          }),
        });
        const data = (await res.json()) as {
          scanId?: string;
          totalCollected?: number;
          error?: string;
          details?: string;
        };

        if (!res.ok || !data.scanId) {
          setAutoBatchResults((prev) =>
            prev.map((row) =>
              row.countryCode === code
                ? {
                    ...row,
                    status: "failed",
                    totalCollected: 0,
                    error: data.error || data.details || "Live search returned 0 items",
                  }
                : row
            )
          );
        } else {
          setAutoBatchResults((prev) =>
            prev.map((row) =>
              row.countryCode === code
                ? {
                    ...row,
                    scanId: data.scanId,
                    status: "completed",
                    totalCollected: data.totalCollected ?? 0,
                  }
                : row
            )
          );
          await trackAppEvent({
            route: "/",
            section: `auto_tier1:${code}`,
            eventType: "scan_run",
          });
        }
      } catch (err) {
        setAutoBatchResults((prev) =>
          prev.map((row) =>
            row.countryCode === code
              ? {
                  ...row,
                  status: "failed",
                  totalCollected: 0,
                  error: err instanceof Error ? err.message : String(err),
                }
              : row
          )
        );
      }
    }

    try {
      const listRes = await fetch("/api/scans");
      if (listRes.ok) {
        const listJson = (await listRes.json()) as { scans?: ScanSummary[] };
        setRecentScans(listJson.scans ?? []);
      }
    } catch {
      // Ignore refresh failure
    }

    setScanStepText("");
    setIsAutoBatchScanning(false);
  };

  return (
    <div className="space-y-6">
      {/* Concise Client-Ready Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-600">
            {t.workspaceEyebrow}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            {t.homeTitle}
          </h1>
          <p className="mt-1 text-sm text-slate-600">{t.homeSubtitle}</p>
        </div>

        {recentScans.length > 0 && (
          <Link
            href={`/results/${recentScans[0].id}`}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 shadow-2xs transition hover:bg-slate-50"
          >
            <span>
              {t.latestPrefix}: {recentScans[0].countryName}
            </span>
            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-800">
              {recentScans[0].totalCollected} {t.urlsUnit}
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
          </Link>
        )}
      </div>

      {/* Primary Workspace Tabs (44px Touch Targets + ARIA) */}
      <div
        role="tablist"
        aria-label="Workspace views"
        className="flex flex-wrap items-center gap-1 border-b border-slate-200"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mainTab === "launcher"}
          onClick={() => setMainTab("launcher")}
          className={`inline-flex min-h-[44px] items-center gap-2 border-b-2 px-4 text-xs font-semibold transition ${
            mainTab === "launcher"
              ? "border-blue-700 text-blue-700"
              : "border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900"
          }`}
        >
          <Globe className="h-4 w-4" aria-hidden="true" />
          <span>{t.tabNewScan}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mainTab === "history"}
          onClick={() => setMainTab("history")}
          className={`inline-flex min-h-[44px] items-center gap-2 border-b-2 px-4 text-xs font-semibold transition ${
            mainTab === "history"
              ? "border-blue-700 text-blue-700"
              : "border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900"
          }`}
        >
          <Clock className="h-4 w-4" aria-hidden="true" />
          <span>{t.tabSavedScans}</span>
          <span className="rounded-full bg-slate-200 px-2 py-0.5 font-mono text-[11px] text-slate-800">
            {recentScans.length}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mainTab === "benchmarks"}
          onClick={() => {
            setMainTab("benchmarks");
            setActiveAnalyticsSection("tab:benchmarks");
            trackAppEvent({ route: "/", section: "tab:benchmarks", eventType: "tab_switch" });
          }}
          className={`inline-flex min-h-[44px] items-center gap-2 border-b-2 px-4 text-xs font-semibold transition ${
            mainTab === "benchmarks"
              ? "border-blue-700 text-blue-700"
              : "border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900"
          }`}
        >
          <BarChart3 className="h-4 w-4" aria-hidden="true" />
          <span>{t.tabBenchmarks}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mainTab === "analytics"}
          onClick={() => {
            setMainTab("analytics");
            setActiveAnalyticsSection("tab:live_analytics");
            trackAppEvent({ route: "/", section: "tab:live_analytics", eventType: "tab_switch" });
            fetchAnalytics();
          }}
          className={`inline-flex min-h-[44px] items-center gap-2 border-b-2 px-4 text-xs font-semibold transition ${
            mainTab === "analytics"
              ? "border-blue-700 text-blue-700"
              : "border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900"
          }`}
        >
          <Activity className="h-4 w-4" aria-hidden="true" />
          <span>Live Users &amp; Ads</span>
        </button>
      </div>

      {/* TAB 1: NEW COUNTRY SCAN LAUNCHER */}
      {mainTab === "launcher" && (
        <div role="tabpanel" className="grid gap-6 lg:grid-cols-12">
          {/* Left 7 Cols: Configuration Form */}
          <div className="space-y-6 lg:col-span-7">
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs">
              {/* Step 1: Tier-1 & Tier-2 Target Markets */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">
                      {t.stepTargetMarket} · T1 ({TIER1_COUNTRY_LIST.length}) · T2 ({TIER2_COUNTRY_LIST.length}) · T3 ({TIER3_COUNTRY_LIST.length}) · T4 ({TIER4_COUNTRY_LIST.length})
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-600">
                      100% live dynamic search per country (zero pre-loaded websites) across Class A, B, C &amp; D free public portals.
                    </p>
                  </div>
                  <span className="font-mono text-[11px] text-slate-600">
                    gl={activePack.gl} · hl={activePack.hl} · /{activePack.appStoreCountryCode}/ · T{activePack.tier}
                  </span>
                </div>

                {/* Tier Filter Tabs */}
                <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setMarketTierFilter("all")}
                    className={`rounded-md border px-2.5 py-1 font-semibold transition ${
                      marketTierFilter === "all"
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    All Markets ({ALL_COUNTRY_LIST.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setMarketTierFilter(1)}
                    className={`rounded-md border px-2.5 py-1 font-semibold transition ${
                      marketTierFilter === 1
                        ? "border-blue-700 bg-blue-700 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    Tier-1 ({TIER1_COUNTRY_LIST.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setMarketTierFilter(2)}
                    className={`rounded-md border px-2.5 py-1 font-semibold transition ${
                      marketTierFilter === 2
                        ? "border-indigo-700 bg-indigo-700 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    Tier-2 ({TIER2_COUNTRY_LIST.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setMarketTierFilter(3)}
                    className={`rounded-md border px-2.5 py-1 font-semibold transition ${
                      marketTierFilter === 3
                        ? "border-amber-700 bg-amber-700 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    Tier-3 ({TIER3_COUNTRY_LIST.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setMarketTierFilter(4)}
                    className={`rounded-md border px-2.5 py-1 font-semibold transition ${
                      marketTierFilter === 4
                        ? "border-emerald-700 bg-emerald-700 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    Tier-4 ({TIER4_COUNTRY_LIST.length})
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {visibleCountryList.map((pack) => {
                    const isSelected = selectedCountry === pack.code;
                    const inAutoQueue = tier1QueueCodes.includes(pack.code);
                    return (
                      <div
                        key={pack.code}
                        className={`flex min-h-[84px] flex-col justify-between rounded-lg border p-2.5 transition ${
                          isSelected
                            ? "border-blue-700 bg-blue-700 text-white shadow-xs"
                            : "border-slate-200 bg-white text-slate-900 hover:border-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-1">
                          <button
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => selectTargetMarket(pack.code)}
                            className="flex flex-1 items-center gap-1.5 text-left font-mono text-xs font-bold"
                          >
                            <span>{pack.code}</span>
                            <span
                              className={`rounded px-1 py-0.5 text-[10px] font-semibold ${
                                isSelected
                                  ? "bg-blue-600 text-blue-50"
                                  : pack.tier === 4
                                    ? "bg-emerald-50 text-emerald-700"
                                    : pack.tier === 3
                                      ? "bg-amber-50 text-amber-800"
                                      : pack.tier === 2
                                        ? "bg-indigo-50 text-indigo-700"
                                        : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              T{pack.tier}
                            </span>
                          </button>
                          <label
                            className="inline-flex cursor-pointer items-center gap-1 text-[10px]"
                            title={`Include ${pack.name} (Tier-${pack.tier}) in Automated batch`}
                          >
                            <input
                              type="checkbox"
                              checked={inAutoQueue}
                              onChange={() => toggleTier1QueueCode(pack.code)}
                              aria-label={`Include ${pack.name} in batch queue`}
                              className="h-3.5 w-3.5 rounded border-slate-300 accent-emerald-600"
                            />
                          </label>
                        </div>
                        <button
                          type="button"
                          onClick={() => selectTargetMarket(pack.code)}
                          className="mt-2 w-full text-left"
                        >
                          <div className="truncate text-xs font-semibold leading-tight">
                            {pack.name}
                          </div>
                          <div
                            className={`mt-0.5 text-[11px] ${
                              isSelected ? "text-blue-100" : "text-slate-600"
                            }`}
                          >
                            {pack.currency} · {pack.region}
                          </div>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Optional Live Topic / Niche Query */}
              <div className="mt-5 border-t border-slate-100 pt-5">
                <label
                  htmlFor="live-topic-input"
                  className="block text-xs font-semibold text-slate-900"
                >
                  Live Search Focus / Problem Topic (Optional)
                </label>
                <input
                  id="live-topic-input"
                  type="text"
                  value={customTopic}
                  onChange={(e) => setCustomTopic(e.target.value)}
                  placeholder="Leave blank for broad country pain scan, or enter a niche (e.g. e-invoicing, clinic HIPAA, payroll)"
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-500 focus:border-blue-700 focus:outline-none"
                />
              </div>

              {/* Step 2: Platform Scope */}
              <div className="mt-6 border-t border-slate-100 pt-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900">
                    {t.stepPlatformScope}
                  </h2>
                  <button
                    type="button"
                    onClick={selectAllPlatforms}
                    className="inline-flex min-h-[44px] items-center px-2 text-xs font-semibold text-blue-700 hover:underline"
                  >
                    {t.selectAll}
                  </button>
                </div>

                <div className="mt-2 grid gap-2.5 sm:grid-cols-4">
                  {(["Web / SaaS", "Android", "iOS"] as PlatformOption[]).map(
                    (platform) => {
                      const active = selectedPlatforms.includes(platform);
                      return (
                        <button
                          key={platform}
                          type="button"
                          aria-pressed={active}
                          onClick={() => togglePlatform(platform)}
                          className={`flex min-h-[44px] items-center justify-between rounded-lg border px-3 text-xs font-semibold transition ${
                            active
                              ? "border-blue-700 bg-blue-50 text-blue-900"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          <span>{platform}</span>
                          {active && (
                            <Check className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
                          )}
                        </button>
                      );
                    }
                  )}
                  <button
                    type="button"
                    aria-pressed={selectedPlatforms.length === 3}
                    onClick={selectAllPlatforms}
                    className={`flex min-h-[44px] items-center justify-between rounded-lg border px-3 text-xs font-semibold transition ${
                      selectedPlatforms.length === 3
                        ? "border-blue-700 bg-blue-50 text-blue-900"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <span>{t.allPlatforms}</span>
                    {selectedPlatforms.length === 3 && (
                      <Check className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="mt-5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
                >
                  <strong className="font-semibold">Error:</strong> {errorMsg}
                </div>
              )}

              {/* Step 3: Execute Live Scan or Automate Tier-1 Batch */}
              <div className="mt-6 space-y-4 border-t border-slate-100 pt-6">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-700">
                    Active Market:{" "}
                    <strong className="font-mono text-blue-700">
                      {activePack.name} ({activePack.code})
                    </strong>{" "}
                    · Batch Queue:{" "}
                    <span className="font-mono text-slate-900">
                      {tier1QueueCodes.length > 0 ? tier1QueueCodes.join(", ") : "None"}
                    </span>
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setTier1QueueCodes(["US", "UK", "CA", "AU", "DE", "NL"])}
                      className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Top 6 Tier-1
                    </button>
                    <button
                      type="button"
                      onClick={() => setTier1QueueCodes(TIER1_COUNTRY_LIST.map((c) => c.code))}
                      className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      All {TIER1_COUNTRY_LIST.length} Tier-1
                    </button>
                    <button
                      type="button"
                      onClick={() => setTier1QueueCodes(TIER2_COUNTRY_LIST.map((c) => c.code))}
                      className="rounded border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-800 hover:bg-indigo-100"
                    >
                      All {TIER2_COUNTRY_LIST.length} Tier-2
                    </button>
                    <button
                      type="button"
                      onClick={() => setTier1QueueCodes(TIER3_COUNTRY_LIST.map((c) => c.code))}
                      className="rounded border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                    >
                      All {TIER3_COUNTRY_LIST.length} Tier-3
                    </button>
                    <button
                      type="button"
                      onClick={() => setTier1QueueCodes(TIER4_COUNTRY_LIST.map((c) => c.code))}
                      className="rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                    >
                      All {TIER4_COUNTRY_LIST.length} Tier-4
                    </button>
                    <button
                      type="button"
                      onClick={() => setTier1QueueCodes(ALL_COUNTRY_LIST.map((c) => c.code))}
                      className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      All {ALL_COUNTRY_LIST.length}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTier1QueueCodes([])}
                      className="rounded border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                {scanStepText && (isScanning || isAutoBatchScanning) && (
                  <div className="flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs font-medium text-blue-900">
                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-blue-700" aria-hidden="true" />
                    <span>{scanStepText}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-slate-600">
                    Live search only · Zero pre-calculated problem URLs
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={isScanning || isAutoBatchScanning || tier1QueueCodes.length === 0}
                      onClick={handleAutoTier1Scan}
                      className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-blue-700 bg-blue-50 px-4 py-2.5 text-xs font-semibold text-blue-800 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isAutoBatchScanning ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {tier1QueueCodes.length > 0 && tier1QueueCodes.length <= 3
                          ? `Auto-Scan (${tier1QueueCodes.join(", ")})`
                          : `Auto-Scan ${tier1QueueCodes.length} Markets`}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={isScanning || isAutoBatchScanning}
                      onClick={handleLaunchScan}
                      className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isScanning ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          <span>{t.runningScanBtn.replace("{code}", activePack.code)}</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                          <span>{t.runScanBtn.replace("{code}", activePack.code)}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {autoBatchResults.length > 0 && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                      Automated Tier-1 to Tier-4 Live Search Results
                    </div>
                    <div className="divide-y divide-slate-200">
                      {autoBatchResults.map((row) => (
                        <div
                          key={row.countryCode}
                          className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-800">
                              {row.countryCode}
                            </span>
                            <span className="font-semibold text-slate-900">
                              {row.countryName}
                            </span>
                            {row.status === "running" && (
                              <span className="inline-flex items-center gap-1 text-blue-700">
                                <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                                Searching live...
                              </span>
                            )}
                            {row.status === "pending" && (
                              <span className="text-slate-600">Queued</span>
                            )}
                            {row.status === "completed" && (
                              <span className="font-mono text-emerald-700">
                                {row.totalCollected} live URLs
                              </span>
                            )}
                            {row.status === "failed" && (
                              <span className="text-rose-700">
                                {row.error || "0 live items"}
                              </span>
                            )}
                          </div>
                          {row.scanId && row.status === "completed" && (
                            <Link
                              href={`/results/${row.scanId}`}
                              className="inline-flex min-h-[36px] items-center gap-1 rounded border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-100"
                            >
                              <span>Open</span>
                              <ArrowRight className="h-3 w-3" aria-hidden="true" />
                            </Link>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Recent Workspace Scans (Compact) */}
            {recentScans.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
                <div className="mb-2 flex items-center justify-between">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                    {t.recentScansTitle}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setMainTab("history")}
                    className="inline-flex min-h-[44px] items-center px-2 text-xs font-semibold text-blue-700 hover:underline"
                  >
                    {t.viewAll} ({recentScans.length})
                  </button>
                </div>
                <div className="divide-y divide-slate-100">
                  {recentScans.slice(0, 3).map((scan) => (
                    <div
                      key={scan.id}
                      className="flex items-center justify-between gap-3 py-2 text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <span className="inline-flex h-7 w-9 items-center justify-center rounded bg-slate-100 font-mono text-[11px] font-bold text-slate-800">
                          {scan.countryCode}
                        </span>
                        <div>
                          <div className="font-semibold text-slate-900">
                            {scan.countryName}
                          </div>
                          <div className="font-mono text-[11px] text-slate-600">
                            {new Date(scan.createdAt).toLocaleDateString()}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="hidden font-mono text-xs text-slate-600 tabular-nums sm:inline">
                          {scan.totalCollected} URLs
                        </span>
                        <Link
                          href={`/results/${scan.id}`}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 font-semibold text-slate-800 hover:bg-slate-50"
                        >
                          <span>Open</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right 5 Cols: Tabbed Country Inspector */}
          <div className="lg:col-span-5">
            <div className="rounded-xl border border-slate-200 bg-white shadow-2xs">
              <div className="border-b border-slate-200 px-5 pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                      {t.marketBenchmarkLabel}
                    </span>
                    <h3 className="text-sm font-semibold text-slate-900">
                      {activePack.name} ({activePack.code}) · {activePack.currency}
                    </h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700">
                      {activePack.language}
                    </span>
                    {SHORT_CODE_TO_SEO_SLUG[activePack.code.toLowerCase()] && (
                      <Link
                        href={`/markets/${SHORT_CODE_TO_SEO_SLUG[activePack.code.toLowerCase()]}`}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-blue-700 hover:bg-slate-50"
                      >
                        <span>Brief</span>
                        <ArrowRight className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                </div>

                <div role="tablist" aria-label="Inspector sections" className="mt-3 flex gap-4 text-xs">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={inspectorTab === "costs"}
                    onClick={() => setInspectorTab("costs")}
                    className={`min-h-[44px] border-b-2 font-semibold transition ${
                      inspectorTab === "costs"
                        ? "border-blue-700 text-blue-700"
                        : "border-transparent text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {t.tabCostsCpi}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={inspectorTab === "sources"}
                    onClick={() => setInspectorTab("sources")}
                    className={`min-h-[44px] border-b-2 font-semibold transition ${
                      inspectorTab === "sources"
                        ? "border-blue-700 text-blue-700"
                        : "border-transparent text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {t.tabSources}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={inspectorTab === "scoring"}
                    onClick={() => setInspectorTab("scoring")}
                    className={`min-h-[44px] border-b-2 font-semibold transition ${
                      inspectorTab === "scoring"
                        ? "border-blue-700 text-blue-700"
                        : "border-transparent text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {t.tabScoringRules}
                  </button>
                </div>
              </div>

              <div role="tabpanel" className="p-5 text-xs">
                {inspectorTab === "costs" && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                        <div className="text-[11px] text-slate-600">{t.googleSearchCpc}</div>
                        <div className="mt-1 font-mono text-sm font-bold text-slate-900 tabular-nums">
                          {activeMarketCost.avgSearchCpc}
                        </div>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                        <div className="text-[11px] text-slate-600">{t.monthlyLaunch}</div>
                        <div className="mt-1 font-mono text-sm font-bold text-slate-900 tabular-nums">
                          {activeMarketCost.recommendedMonthlyLaunchBudget}
                        </div>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                        <div className="text-[11px] text-slate-600">{t.iosCpi}</div>
                        <div className="mt-1 font-mono text-sm font-bold text-slate-900 tabular-nums">
                          {activeMarketCost.avgIosCpi}
                        </div>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                        <div className="text-[11px] text-slate-600">{t.androidCpi}</div>
                        <div className="mt-1 font-mono text-sm font-bold text-slate-900 tabular-nums">
                          {activeMarketCost.avgAndroidCpi}
                        </div>
                      </div>
                    </div>

                    <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 px-3.5">
                      <div className="py-2.5">
                        <div className="text-[11px] text-slate-600">
                          {t.first1000Installs}
                        </div>
                        <div className="mt-0.5 font-mono font-semibold text-slate-900">
                          {activeMarketCost.costPer1000MobileInstalls}
                        </div>
                      </div>
                      <div className="flex items-center justify-between py-2.5">
                        <span className="text-slate-600">{t.gate2Sprint}</span>
                        <span className="font-mono font-semibold text-emerald-700">
                          {activeMarketCost.minGate2ValidationSprintCost}
                        </span>
                      </div>
                      <div className="flex items-center justify-between py-2.5">
                        <span className="text-slate-600">{t.b2bSocialCpm}</span>
                        <span className="font-mono font-semibold text-slate-900">
                          {activeMarketCost.avgB2bSocialCpm}
                        </span>
                      </div>
                      <div className="py-2.5">
                        <div className="text-[11px] text-slate-600">{t.localizationSetup}</div>
                        <div className="mt-0.5 font-medium text-slate-800">
                          {activeMarketCost.localizationAndComplianceSetupCost}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {inspectorTab === "sources" && (
                  <div className="space-y-4">
                    <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-3 text-[11px] text-blue-900">
                      <strong className="font-semibold">
                        Step 1 Foundation · {activePack.name} ({activePack.code}):
                      </strong>{" "}
                      Zero pre-loaded websites. Live discovery dynamically resolves{" "}
                      <span className="font-mono font-semibold">
                        gl={activePack.gl} · hl={activePack.hl} · iso2={activePack.iso2}
                      </span>{" "}
                      into local portals &amp; date-windowed macro feeds on every scan.
                    </div>

                    <div>
                      <div className="font-semibold text-slate-900">
                        Step 1A · Core Country Research Portals (Dynamic Discovery)
                      </div>
                      <div className="mt-1.5 space-y-1.5 text-[11px] text-slate-700">
                        <div className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                          <span className="font-semibold text-slate-900">
                            1. Open Government &amp; Statistics (Class C):
                          </span>{" "}
                          Wikidata P856 bureaus +{" "}
                          <span className="font-mono">
                            World Bank ({activePack.iso2})
                          </span>{" "}
                          + Eurostat / Data.gov / ONS UK + Similarweb &amp; Apple Top Grossing Charts
                        </div>
                        <div className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                          <span className="font-semibold text-slate-900">
                            2. Consumer Complaints &amp; Watchdogs (Class A/B):
                          </span>{" "}
                          Local watchdogs &amp; EUR-Lex +{" "}
                          <span className="font-mono">
                            Play Store ({activePack.gl})
                          </span>{" "}
                          +{" "}
                          <span className="font-mono">
                            App Store ({activePack.appStoreCountryCode})
                          </span>{" "}
                          + Trustpilot + Android/Apple Policy
                        </div>
                        <div className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                          <span className="font-semibold text-slate-900">
                            3. Entrepreneur &amp; Civic Portals (Class A/B):
                          </span>{" "}
                          r/androidapps, r/ios, r/iphone, r/SaaS, r/startups, r/Entrepreneur, XDA Forums, MacRumors, Indie Hackers, Ombudsman &amp; GitHub
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className="font-semibold text-slate-900">
                        Step 1B · Live Macro Context Windows ({activePack.code})
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {[
                          `Past 1 Month (when:30d · Economic & Social Strain)`,
                          `Past 3 Months (when:90d · Infrastructure & Supply Chain)`,
                          `Past 6 Months (when:180d · Transitions & Geopolitics)`,
                        ].map((d) => (
                          <span
                            key={d}
                            className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-800"
                          >
                            {d}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="font-semibold text-slate-900">
                        Class D · Dynamic Live Competitors
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {[
                          `itunes.apple.com/search?country=${activePack.appStoreCountryCode}`,
                          `play.google.com/store/search?gl=${activePack.gl}`,
                          "G2 / Capterra / Product Hunt / AlternativeTo",
                          "Appfigures / Sensor Tower / AppFollow",
                          "search.f-droid.org & GitHub",
                        ].map((d) => (
                          <span
                            key={d}
                            className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-800"
                          >
                            {d}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {inspectorTab === "scoring" && (
                  <div className="space-y-3.5">
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] text-slate-900">
                      (Pain×5) + (WTP×4) + (Freq×3) + (White×3) + (Org×3) + (Urg×2)
                    </div>
                    <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 px-3.5 text-[11px]">
                      <div className="flex justify-between py-2">
                        <span className="font-semibold text-emerald-700">Tier 1 Go</span>
                        <span className="font-mono font-semibold text-slate-900">&gt; 70 / 100</span>
                      </div>
                      <div className="flex justify-between py-2">
                        <span className="font-semibold text-amber-700">Tier 2 Hold</span>
                        <span className="font-mono font-semibold text-slate-900">50 – 70 / 100</span>
                      </div>
                      <div className="flex justify-between py-2">
                        <span className="font-semibold text-rose-700">No-Go</span>
                        <span className="font-mono font-semibold text-slate-900">&lt;= 49 / 100</span>
                      </div>
                    </div>
                    <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-[11px] text-amber-950">
                      <div className="font-semibold">Kill-Switch Caps (Max 49):</div>
                      <ul className="mt-1 space-y-1 text-amber-900">
                        <li>• Organic channel score === 1</li>
                        <li>• Unauthorized tax or legal advice risk</li>
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SAVED SCANS HISTORY */}
      {mainTab === "history" && (
        <div role="tabpanel" className="rounded-xl border border-slate-200 bg-white shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
            <h2 className="text-sm font-semibold text-slate-900">{t.savedScansTitle}</h2>
            <button
              type="button"
              onClick={() => setMainTab("launcher")}
              className="inline-flex min-h-[44px] items-center rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800"
            >
              {t.newScanBtn}
            </button>
          </div>

          {loadingHistory ? (
            <div className="flex items-center gap-2 p-6 text-xs text-slate-600">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Loading...
            </div>
          ) : recentScans.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-600">
              No scans yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
                  <tr>
                    <th className="px-6 py-3">{t.colMarket}</th>
                    <th className="px-4 py-3">{t.colScanId}</th>
                    <th className="px-4 py-3">{t.colPlatforms}</th>
                    <th className="px-4 py-3">{t.colCollected}</th>
                    <th className="px-4 py-3">{t.colDate}</th>
                    <th className="px-6 py-3 text-right">{t.colReport}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentScans.map((scan) => {
                    let platforms: string[] = [];
                    try {
                      platforms = JSON.parse(scan.platformsJson);
                    } catch {
                      platforms = ["Web / SaaS", "Android", "iOS"];
                    }
                    return (
                      <tr key={scan.id} className="hover:bg-slate-50">
                        <td className="px-6 py-3 font-semibold text-slate-900">
                          <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px]">
                            {scan.countryCode}
                          </span>
                          {scan.countryName}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                          {scan.id}
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          {platforms.join(", ")}
                        </td>
                        <td className="px-4 py-3 font-mono font-semibold text-slate-900 tabular-nums">
                          {scan.totalCollected} URLs
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {new Date(scan.createdAt).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-3 text-right">
                          <Link
                            href={`/results/${scan.id}`}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 font-semibold text-slate-800 hover:bg-slate-50"
                          >
                            <span>Open</span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: SIDE-BY-SIDE MARKET COST & CPI BENCHMARKS */}
      {mainTab === "benchmarks" && (
        <div role="tabpanel" className="rounded-xl border border-slate-200 bg-white shadow-2xs">
          <div className="border-b border-slate-200 px-6 py-4">
            <h2 className="text-sm font-semibold text-slate-900">
              {t.crossCountryTitle}
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
                <tr>
                  <th className="px-5 py-3">{t.colCountry}</th>
                  <th className="px-4 py-3">{t.colSearchCpc}</th>
                  <th className="px-4 py-3">{t.iosCpi}</th>
                  <th className="px-4 py-3">{t.androidCpi}</th>
                  <th className="px-4 py-3">{t.col1000Installs}</th>
                  <th className="px-4 py-3">{t.colValidationSprint}</th>
                  <th className="px-4 py-3">{t.colMonthlyBudget}</th>
                  <th className="px-5 py-3 text-right">{t.colAction}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {Object.values(MARKET_COST_BENCHMARKS).map((mkt) => (
                  <tr key={mkt.countryCode} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-semibold text-slate-900">
                      <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px]">
                        {mkt.countryCode}
                      </span>
                      {mkt.countryName}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-800 tabular-nums">
                      {mkt.avgSearchCpc}
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900 tabular-nums">
                      {mkt.avgIosCpi}
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900 tabular-nums">
                      {mkt.avgAndroidCpi}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-700">
                      {mkt.costPer1000MobileInstalls}
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-emerald-700 tabular-nums">
                      {mkt.minGate2ValidationSprintCost}
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900 tabular-nums">
                      {mkt.recommendedMonthlyLaunchBudget}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        {SHORT_CODE_TO_SEO_SLUG[mkt.countryCode.toLowerCase()] && (
                          <Link
                            href={`/markets/${SHORT_CODE_TO_SEO_SLUG[mkt.countryCode.toLowerCase()]}`}
                            className="inline-flex min-h-[44px] items-center rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-blue-700 hover:bg-slate-100"
                          >
                            Brief
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            selectTargetMarket(mkt.countryCode);
                            setMainTab("launcher");
                          }}
                          className="inline-flex min-h-[44px] items-center rounded-lg border border-slate-300 bg-white px-3 font-semibold text-slate-800 hover:bg-slate-50"
                        >
                          Select
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: LIVE USERS, AD PERFORMANCE & TIME SPENT */}
      {mainTab === "analytics" && (
        <div role="tabpanel" className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-6 py-4 shadow-2xs">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Activity className="h-4 w-4 text-blue-700" aria-hidden="true" />
                Live App Users, Country / Device Breakdown &amp; Dwell Time
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Upserted D1 telemetry ({analytics?.summary.storageRowsCount ?? 0} rolled-up rows from{" "}
                {analytics?.summary.totalRawEvents ?? 0} raw events).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Analytics timeframe"
                className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1"
              >
                {(
                  [
                    { id: "24h", label: "24h" },
                    { id: "7d", label: "7d" },
                    { id: "30d", label: "30d" },
                    { id: "all", label: "All" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={analyticsRange === opt.id}
                    onClick={() => {
                      setAnalyticsRange(opt.id);
                      void fetchAnalytics(opt.id);
                    }}
                    className={`min-h-[36px] rounded-md px-3 text-xs font-semibold transition ${
                      analyticsRange === opt.id
                        ? "bg-white text-blue-700 shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => fetchAnalytics()}
                disabled={loadingAnalytics}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
              >
                {loadingAnalytics ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Activity className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
                )}
                Refresh Telemetry
              </button>
            </div>
          </div>

          {loadingAnalytics && !analytics ? (
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-6 text-xs text-slate-600 shadow-2xs">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Loading analytics...
            </div>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                    Unique App Users
                  </div>
                  <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                    {analytics?.summary.totalUniqueUsers ?? 0}
                  </div>
                  <div className="mt-1 text-xs text-slate-600">
                    Active last 5 min:{" "}
                    <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                      {analytics?.summary.activeUsersLast5Min ?? 0}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                    Avg Session Dwell Time
                  </div>
                  <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                    {analytics?.summary.avgSessionDurationSeconds ?? 0}s
                  </div>
                  <div className="mt-1 text-xs text-slate-600">
                    Total logged:{" "}
                    <span className="font-mono font-semibold text-slate-800 tabular-nums">
                      {analytics?.summary.totalTimeSpentSeconds ?? 0}s
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                    Waitlist &amp; Deposits
                  </div>
                  <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                    {analytics?.summary.totalWaitlistSignups ?? 0} /{" "}
                    {analytics?.summary.totalStripeDeposits ?? 0}
                  </div>
                  <div className="mt-1 text-xs text-slate-600">
                    Validation pages:{" "}
                    <span className="font-mono font-semibold text-slate-800 tabular-nums">
                      {analytics?.summary.totalValidationPages ?? 0}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                    Scans &amp; Page Views
                  </div>
                  <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                    {analytics?.summary.totalScansExecuted ?? 0}
                  </div>
                  <div className="mt-1 text-xs text-slate-600">
                    Total page views:{" "}
                    <span className="font-mono font-semibold text-slate-800 tabular-nums">
                      {analytics?.summary.totalPageViews ?? 0}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-white shadow-2xs">
                  <div className="border-b border-slate-200 px-6 py-4">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Users by Country (CF-IPCountry / Region)
                    </h3>
                  </div>
                  {!analytics?.countryBreakdown || analytics.countryBreakdown.length === 0 ? (
                    <div className="p-6 text-xs text-slate-600">
                      No country telemetry recorded for this timeframe yet.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
                          <tr>
                            <th className="px-6 py-3">Country</th>
                            <th className="px-4 py-3 text-right">Users</th>
                            <th className="px-4 py-3 text-right">Views</th>
                            <th className="px-4 py-3 text-right">Signups</th>
                            <th className="px-6 py-3 text-right">Avg Dwell</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {analytics.countryBreakdown.map((c) => (
                            <tr key={c.countryCode} className="hover:bg-slate-50">
                              <td className="px-6 py-3 font-mono font-semibold text-slate-900">
                                {c.countryCode}
                              </td>
                              <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900">
                                {c.users}
                              </td>
                              <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                                {c.views}
                              </td>
                              <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-emerald-700">
                                {c.signups}
                              </td>
                              <td className="px-6 py-3 text-right font-mono tabular-nums text-blue-700">
                                {c.avgSecondsPerUser}s
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 bg-white shadow-2xs">
                  <div className="border-b border-slate-200 px-6 py-4">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Users by Device &amp; Active UI Languages
                    </h3>
                  </div>
                  {!analytics?.deviceBreakdown || analytics.deviceBreakdown.length === 0 ? (
                    <div className="p-6 text-xs text-slate-600">
                      No device or language telemetry recorded for this timeframe yet.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
                            <tr>
                              <th className="px-6 py-3">Device</th>
                              <th className="px-4 py-3 text-right">Users</th>
                              <th className="px-4 py-3 text-right">Views</th>
                              <th className="px-6 py-3 text-right">Avg Dwell</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {analytics.deviceBreakdown.map((d) => (
                              <tr key={d.deviceType} className="hover:bg-slate-50">
                                <td className="px-6 py-3 font-semibold text-slate-900">
                                  {d.deviceType}
                                </td>
                                <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900">
                                  {d.users}
                                </td>
                                <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                                  {d.views}
                                </td>
                                <td className="px-6 py-3 text-right font-mono tabular-nums text-blue-700">
                                  {d.avgSecondsPerUser}s
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {analytics.languageBreakdown && analytics.languageBreakdown.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 px-6 py-3 text-xs text-slate-600">
                          <span className="font-semibold text-slate-800">UI Locales:</span>
                          {analytics.languageBreakdown.map((l) => (
                            <span
                              key={l.uiLang}
                              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-800"
                            >
                              {l.uiLang.toUpperCase()} · {l.users}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white shadow-2xs">
                <div className="border-b border-slate-200 px-6 py-4">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Ad Campaign Performance (UTM Source / Medium / Campaign)
                  </h3>
                </div>
                {!analytics || analytics.adPerformance.length === 0 ? (
                  <div className="p-6 text-xs text-slate-600">
                    No UTM ad sessions logged yet. Visit with ?utm_source=...&amp;utm_medium=...&amp;utm_campaign=... to track paid or organic traffic.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
                        <tr>
                          <th className="px-6 py-3">Source</th>
                          <th className="px-4 py-3">Medium</th>
                          <th className="px-4 py-3">Campaign</th>
                          <th className="px-4 py-3 text-right">Users</th>
                          <th className="px-4 py-3 text-right">Views</th>
                          <th className="px-4 py-3 text-right">Scans</th>
                          <th className="px-4 py-3 text-right">Signups</th>
                          <th className="px-4 py-3 text-right">Deposits</th>
                          <th className="px-4 py-3 text-right">Conv %</th>
                          <th className="px-6 py-3 text-right">Avg Dwell</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {analytics.adPerformance.map((ad, idx) => (
                          <tr key={`${ad.utmSource}-${ad.utmCampaign}-${idx}`} className="hover:bg-slate-50">
                            <td className="px-6 py-3 font-semibold text-slate-900">{ad.utmSource}</td>
                            <td className="px-4 py-3 text-slate-700">{ad.utmMedium}</td>
                            <td className="px-4 py-3 font-mono text-[11px] text-slate-700">{ad.utmCampaign}</td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900">{ad.visitors}</td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">{ad.pageViews}</td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">{ad.scansRun}</td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-700 font-semibold">{ad.signups}</td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-blue-700 font-semibold">{ad.deposits}</td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900">{ad.conversionRate}%</td>
                            <td className="px-6 py-3 text-right font-mono tabular-nums text-slate-700">{ad.avgTimeSeconds}s</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white shadow-2xs">
                <div className="border-b border-slate-200 px-6 py-4">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Where Users Spend Time (Route &amp; Section Dwell Breakdown)
                  </h3>
                </div>
                {!analytics || analytics.timeBreakdown.length === 0 ? (
                  <div className="p-6 text-xs text-slate-600">
                    No section dwell data recorded yet. Stay on any tab or route for 10+ seconds to capture heartbeat dwell intervals.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
                        <tr>
                          <th className="px-6 py-3">Route</th>
                          <th className="px-4 py-3">Section</th>
                          <th className="px-4 py-3 text-right">Users</th>
                          <th className="px-4 py-3 text-right">Views</th>
                          <th className="px-4 py-3 text-right">Total Time</th>
                          <th className="px-6 py-3 text-right">Avg / User</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {analytics.timeBreakdown.map((row, idx) => (
                          <tr key={`${row.route}-${row.section}-${idx}`} className="hover:bg-slate-50">
                            <td className="px-6 py-3 font-mono text-[11px] font-semibold text-slate-900">{row.route}</td>
                            <td className="px-4 py-3 text-slate-700">{row.section}</td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900">{row.users}</td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">{row.views}</td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-slate-900">{row.totalSeconds}s</td>
                            <td className="px-6 py-3 text-right font-mono tabular-nums text-blue-700 font-semibold">{row.avgSecondsPerUser}s</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
