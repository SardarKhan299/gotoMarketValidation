"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Cpu,
  ExternalLink,
  Flame,
  Gamepad2,
  Globe,
  Loader2,
  MapPin,
  MessageSquareWarning,
  RefreshCw,
  SearchX,
  Smartphone,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { ALL_CAPABILITY_MARKETS } from "@/lib/capabilities/markets";
import type { RegionalTrendsResponse } from "@/lib/trending/regionalTrends";
import type { WorstSignalsResponse } from "@/lib/trending/worstSignals";
import { setActiveAnalyticsSection, trackAppEvent } from "@/components/AnalyticsTracker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type ViewMode = "top" | "worst";
type TrendTab = "topics" | "ai" | "papers" | "websites" | "apps" | "games";
type WorstTab = "worstReviews" | "worstApps" | "worstWebIdeas" | "lowSearchKeywords";

function buildValidateHref(countryCode: string, topic: string): string {
  const clean = topic.trim().slice(0, 110);
  return `/?country=${encodeURIComponent(countryCode)}&topic=${encodeURIComponent(clean)}`;
}

export default function TrendingPage() {
  const [selectedCountry, setSelectedCountry] = useState<string>("");
  const [viewMode, setViewMode] = useState<ViewMode>("top");
  const [activeTab, setActiveTab] = useState<TrendTab>("topics");
  const [activeWorstTab, setActiveWorstTab] = useState<WorstTab>("worstReviews");
  const [platformFilter, setPlatformFilter] = useState<"ALL" | "iOS" | "Android">("ALL");
  const [data, setData] = useState<RegionalTrendsResponse | null>(null);
  const [worstData, setWorstData] = useState<WorstSignalsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [worstLoading, setWorstLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [worstError, setWorstError] = useState<string | null>(null);

  const loadTrends = useCallback(async (countryCode?: string) => {
    setLoading(true);
    setError(null);
    try {
      const qs = countryCode ? `?country=${encodeURIComponent(countryCode)}` : "";
      const res = await fetch(`/api/trending${qs}`);
      const json = (await res.json()) as RegionalTrendsResponse & { error?: string };
      if (!res.ok) throw new Error(json.error || "Failed to load trending feeds");
      setData(json);
      if (!countryCode && json.country?.code) {
        setSelectedCountry(json.country.code);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load regional trends");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadWorstSignals = useCallback(async (countryCode?: string) => {
    setWorstLoading(true);
    setWorstError(null);
    try {
      const qs = countryCode ? `?country=${encodeURIComponent(countryCode)}` : "";
      const res = await fetch(`/api/trending/worst${qs}`);
      const json = (await res.json()) as WorstSignalsResponse & { error?: string };
      if (!res.ok) throw new Error(json.error || "Failed to load worst & gap signals");
      setWorstData(json);
    } catch (e) {
      setWorstError(e instanceof Error ? e.message : "Failed to load worst & gap signals");
    } finally {
      setWorstLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTrends();
  }, [loadTrends]);

  useEffect(() => {
    if (viewMode === "worst" && !worstData && !worstLoading) {
      void loadWorstSignals(selectedCountry || undefined);
    }
  }, [viewMode, worstData, worstLoading, selectedCountry, loadWorstSignals]);

  useEffect(() => {
    const sec = viewMode === "top" ? `trending_${activeTab}` : `trending_worst_${activeWorstTab}`;
    setActiveAnalyticsSection(sec);
    void trackAppEvent({ route: "/trending", section: sec, eventType: "tab_switch" });
  }, [viewMode, activeTab, activeWorstTab]);

  const activeCountryCode = data?.country.code || selectedCountry || "US";

  const tabs: Array<{ id: TrendTab; label: string; count: number; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "topics", label: "Trending Topics", count: data?.topics.length ?? 0, icon: TrendingUp },
    { id: "ai", label: "AI News & Topics", count: data?.aiNews.length ?? 0, icon: Cpu },
    { id: "papers", label: "Research Papers", count: data?.papers.length ?? 0, icon: BookOpen },
    { id: "websites", label: "Websites & SaaS", count: data?.websites.length ?? 0, icon: Globe },
    { id: "apps", label: "Top Apps", count: data?.apps.length ?? 0, icon: Smartphone },
    { id: "games", label: "Top Games", count: data?.games.length ?? 0, icon: Gamepad2 },
  ];

  const worstTabs: Array<{ id: WorstTab; label: string; count: number; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "worstReviews", label: "1★–2★ App Reviews", count: worstData?.worstReviews.length ?? 0, icon: MessageSquareWarning },
    { id: "worstApps", label: "Worst / Low-Rated Apps", count: worstData?.worstApps.length ?? 0, icon: AlertTriangle },
    { id: "worstWebIdeas", label: "Worst Web & SaaS Ideas", count: worstData?.worstWebIdeas.length ?? 0, icon: TrendingDown },
    { id: "lowSearchKeywords", label: "Low-Search Keywords", count: worstData?.lowSearchKeywords.length ?? 0, icon: SearchX },
  ];

  return (
    <div className="space-y-6">
      {/* Header + Region Selector */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="gap-1 font-mono text-[11px]">
              <Flame className="h-3 w-3 text-orange-600" aria-hidden="true" />
              Live Regional Discovery
            </Badge>
            {data && (
              <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                <MapPin className="h-3 w-3" aria-hidden="true" />
                {data.detectedFromHeader ? "Auto-detected region:" : "Selected market:"}{" "}
                <strong className="text-slate-800">
                  {data.country.name} ({data.country.code})
                </strong>
              </span>
            )}
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            Trending Topics, Apps, Games &amp; Websites
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Discover what people are actively searching, downloading, and launching right now — then click any item to validate it with real market evidence.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="trending-country-select" className="sr-only">
            Select country or region
          </label>
          <select
            id="trending-country-select"
            value={selectedCountry}
            onChange={(e) => {
              const code = e.target.value;
              setSelectedCountry(code);
              void loadTrends(code);
              if (viewMode === "worst") {
                void loadWorstSignals(code);
              } else {
                setWorstData(null);
              }
            }}
            className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 focus:border-blue-700 focus:outline-none"
          >
            {ALL_CAPABILITY_MARKETS.map((m) => (
              <option key={m.code} value={m.code}>
                {m.name} ({m.code}) · T{m.tier}
              </option>
            ))}
          </select>

          <Button
            type="button"
            variant="outline"
            disabled={loading || worstLoading}
            onClick={() => {
              if (viewMode === "top") {
                void loadTrends(selectedCountry || undefined);
              } else {
                void loadWorstSignals(selectedCountry || undefined);
              }
            }}
            className="min-h-[44px] gap-1.5 text-xs"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading || worstLoading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            Refresh
          </Button>
        </div>
      </div>

      {/* Mode Switcher: Top Trending vs Worst & Gap Signals (Top 25) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Signal polarity mode"
          className="inline-flex rounded-lg border border-slate-200 bg-white p-1 text-xs"
        >
          <button
            type="button"
            onClick={() => setViewMode("top")}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-3.5 font-semibold transition ${
              viewMode === "top"
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Flame className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Top Trending</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("worst")}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-3.5 font-semibold transition ${
              viewMode === "worst"
                ? "bg-rose-700 text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Worst &amp; Gap Signals (Top 25)</span>
          </button>
        </div>
        {viewMode === "worst" && (
          <p className="text-xs text-slate-500">
            Live 1★–2★ app complaints, lowest-rated apps, failed/zero-traction web ideas &amp; low-search keywords.
          </p>
        )}
      </div>

      {/* Tabs */}
      {viewMode === "top" ? (
        <div
          role="tablist"
          aria-label="Trending categories"
          className="flex flex-wrap gap-2 border-b border-slate-200 pb-2"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-3.5 text-xs font-semibold transition ${
                  active
                    ? "bg-slate-900 text-white"
                    : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                    active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <div
          role="tablist"
          aria-label="Worst and gap signal categories"
          className="flex flex-wrap gap-2 border-b border-slate-200 pb-2"
        >
          {worstTabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeWorstTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveWorstTab(tab.id)}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-3.5 text-xs font-semibold transition ${
                  active
                    ? "bg-slate-900 text-white"
                    : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                    active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {viewMode === "top" && error && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
          {error}
        </div>
      )}

      {viewMode === "worst" && worstError && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
          {worstError}
        </div>
      )}

      {viewMode === "top" ? (
        loading && !data ? (
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-8 text-xs text-slate-600">
            <Loader2 className="h-4 w-4 animate-spin text-blue-700" aria-hidden="true" />
            <span>Fetching live regional trends...</span>
          </div>
        ) : (
          <>
            {/* TAB 1: TRENDING TOPICS */}
          {activeTab === "topics" && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(data?.topics ?? []).length === 0 ? (
                <Card className="sm:col-span-2 lg:col-span-3">
                  <CardContent className="p-6 text-xs text-slate-600">
                    Google Trends RSS did not return items for {data?.country.name ?? activeCountryCode} right now (status:{" "}
                    <span className="font-mono">{data?.sourceStatus.googleTrends ?? "unknown"}</span>). Try switching to Top Apps, Top Games, or Websites &amp; SaaS, or pick another country.
                  </CardContent>
                </Card>
              ) : (
                data!.topics.map((topic, idx) => (
                  <Card key={topic.id} className="flex flex-col justify-between">
                    <CardContent className="flex h-full flex-col justify-between gap-3 p-4">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold text-slate-400">
                            #{idx + 1}
                          </span>
                          {topic.approxTraffic && (
                            <Badge variant="secondary" className="font-mono text-[10px]">
                              {topic.approxTraffic} searches
                            </Badge>
                          )}
                        </div>
                        <h2 className="mt-1.5 text-sm font-semibold text-slate-900">
                          {topic.title}
                        </h2>
                        {topic.newsTitle && (
                          <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                            {topic.newsTitle}
                            {topic.newsSource ? ` — ${topic.newsSource}` : ""}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                        <a
                          href={topic.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-[36px] items-center gap-1 text-xs font-medium text-slate-600 hover:text-blue-700"
                        >
                          <span>Source</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                        <Link
                          href={buildValidateHref(activeCountryCode, topic.title)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800"
                        >
                          <span>Validate idea</span>
                          <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          )}

          {/* TAB 5 & 6: TOP APPS & TOP GAMES (iOS + ANDROID) */}
          {(activeTab === "apps" || activeTab === "games") && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
                  {(["ALL", "iOS", "Android"] as const).map((plat) => (
                    <button
                      key={plat}
                      type="button"
                      aria-pressed={platformFilter === plat}
                      onClick={() => setPlatformFilter(plat)}
                      className={`min-h-[36px] rounded-md px-3 font-semibold transition ${
                        platformFilter === plat
                          ? "bg-slate-900 text-white"
                          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      }`}
                    >
                      {plat === "ALL" ? "All (iOS + Android)" : plat}
                    </button>
                  ))}
                </div>
                <span className="text-xs text-slate-500">
                  Live Apple App Store + Google Play charts ({data?.country.name ?? activeCountryCode} / Global)
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {(() => {
                  const sourceList = (activeTab === "apps" ? data?.apps : data?.games) ?? [];
                  const filtered =
                    platformFilter === "ALL"
                      ? sourceList
                      : sourceList.filter((a) => a.platform === platformFilter);
                  if (filtered.length === 0) {
                    return (
                      <Card className="sm:col-span-2 lg:col-span-3">
                        <CardContent className="p-6 text-xs text-slate-600">
                          No live {platformFilter === "ALL" ? "iOS or Android" : platformFilter} chart items returned right now.
                        </CardContent>
                      </Card>
                    );
                  }
                  return filtered.map((app) => (
                    <Card key={app.id} className="flex flex-col justify-between">
                      <CardContent className="flex h-full flex-col justify-between gap-3 p-4">
                        <div className="flex items-start gap-3">
                          {app.iconUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={app.iconUrl}
                              alt=""
                              width={48}
                              height={48}
                              className="h-12 w-12 shrink-0 rounded-xl border border-slate-200 object-cover"
                            />
                          ) : (
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-100 font-mono text-xs font-bold text-slate-500">
                              #{app.rank}
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[10px] font-bold text-slate-400">
                                #{app.rank}
                              </span>
                              <Badge
                                variant={app.platform === "iOS" ? "secondary" : "outline"}
                                className="text-[10px]"
                              >
                                {app.platform}
                              </Badge>
                              {app.rating && (
                                <span className="font-mono text-[10px] font-semibold text-amber-700">
                                  {app.rating}
                                </span>
                              )}
                            </div>
                            <h2 className="mt-1 truncate text-sm font-semibold text-slate-900">
                              {app.name}
                            </h2>
                            <p className="truncate text-xs text-slate-500">
                              {app.developer} · {app.category}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                          <a
                            href={app.storeUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex min-h-[36px] items-center gap-1 text-xs font-medium text-slate-600 hover:text-blue-700"
                          >
                            <span>{app.source}</span>
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                          <Link
                            href={buildValidateHref(activeCountryCode, `${app.name} alternative`)}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800"
                          >
                            <span>Validate niche</span>
                            <ArrowRight className="h-3 w-3" aria-hidden="true" />
                          </Link>
                        </div>
                      </CardContent>
                    </Card>
                  ));
                })()}
              </div>
            </div>
          )}

          {/* TAB 2: TRENDING AI NEWS & TOPICS */}
          {activeTab === "ai" && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(data?.aiNews ?? []).length === 0 ? (
                <Card className="sm:col-span-2 lg:col-span-3">
                  <CardContent className="p-6 text-xs text-slate-600">
                    No live AI news or rising AI repositories returned right now.
                  </CardContent>
                </Card>
              ) : (
                data!.aiNews.map((item) => (
                  <Card key={item.id} className="flex flex-col justify-between">
                    <CardContent className="flex h-full flex-col justify-between gap-3 p-4">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant="outline" className="text-[10px]">
                            {item.source}
                          </Badge>
                          <span className="font-mono text-[11px] font-semibold text-slate-700">
                            {item.metricLabel}
                          </span>
                        </div>
                        <h2 className="mt-1.5 line-clamp-2 text-sm font-semibold text-slate-900">
                          {item.title}
                        </h2>
                        <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                          {item.subtitle}
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-[36px] items-center gap-1 text-xs font-medium text-slate-600 hover:text-blue-700"
                        >
                          <span>Read</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                        <Link
                          href={buildValidateHref(activeCountryCode, item.title)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800"
                        >
                          <span>Validate AI idea</span>
                          <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          )}

          {/* TAB 3: TRENDING RESEARCH PAPERS (OPENALEX + ARXIV + GOOGLE SCHOLAR) */}
          {activeTab === "papers" && (
            <div className="grid gap-3 sm:grid-cols-2">
              {(data?.papers ?? []).length === 0 ? (
                <Card className="sm:col-span-2">
                  <CardContent className="p-6 text-xs text-slate-600">
                    No live OpenAlex or arXiv research papers returned right now.
                  </CardContent>
                </Card>
              ) : (
                data!.papers.map((paper) => (
                  <Card key={paper.id} className="flex flex-col justify-between">
                    <CardContent className="flex h-full flex-col justify-between gap-3 p-4">
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <Badge variant="outline" className="text-[10px]">
                              {paper.source}
                            </Badge>
                            {paper.year && (
                              <span className="font-mono text-[10px] text-slate-500">
                                {paper.year}
                              </span>
                            )}
                          </div>
                          {paper.citedByCount !== null && (
                            <Badge variant="secondary" className="font-mono text-[10px]">
                              {paper.citedByCount.toLocaleString("en-US")} citations
                            </Badge>
                          )}
                        </div>
                        <h2 className="mt-1.5 line-clamp-2 text-sm font-semibold text-slate-900">
                          {paper.title}
                        </h2>
                        <p className="mt-1 truncate text-xs text-slate-600">
                          {paper.authors} · <span className="text-slate-500">{paper.venue}</span>
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                        <div className="flex items-center gap-3">
                          <a
                            href={paper.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex min-h-[36px] items-center gap-1 text-xs font-medium text-slate-700 hover:text-blue-700"
                          >
                            <span>Paper</span>
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                          <a
                            href={paper.scholarUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex min-h-[36px] items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
                          >
                            <span>Google Scholar</span>
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        </div>
                        <Link
                          href={buildValidateHref(activeCountryCode, paper.title)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800"
                        >
                          <span>Validate idea</span>
                          <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          )}

          {/* TAB 4: TRENDING WEBSITES & SAAS */}
          {activeTab === "websites" && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(data?.websites ?? []).length === 0 ? (
                <Card className="sm:col-span-2 lg:col-span-3">
                  <CardContent className="p-6 text-xs text-slate-600">
                    No live website or SaaS launches returned right now.
                  </CardContent>
                </Card>
              ) : (
                data!.websites.map((site) => (
                  <Card key={site.id} className="flex flex-col justify-between">
                    <CardContent className="flex h-full flex-col justify-between gap-3 p-4">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant="outline" className="text-[10px]">
                            {site.source}
                          </Badge>
                          <span className="font-mono text-[11px] font-semibold text-slate-700">
                            {site.metricLabel}
                          </span>
                        </div>
                        <h2 className="mt-1.5 line-clamp-2 text-sm font-semibold text-slate-900">
                          {site.title}
                        </h2>
                        <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                          {site.subtitle}
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                        <a
                          href={site.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-[36px] items-center gap-1 text-xs font-medium text-slate-600 hover:text-blue-700"
                        >
                          <span>Visit</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                        <Link
                          href={buildValidateHref(activeCountryCode, site.title)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800"
                        >
                          <span>Validate idea</span>
                          <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          )}

          {/* Source Provenance Footer */}
          {data && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-[11px] text-slate-500">
              <span>
                Live public feeds: Google Trends ({data.sourceStatus.googleTrends}) · AI News ({data.sourceStatus.aiNews}) · OpenAlex/arXiv Papers ({data.sourceStatus.academicPapers}) · Show HN ({data.sourceStatus.hackerNews}) · GitHub ({data.sourceStatus.githubRising}) · Apple &amp; Play Store ({data.sourceStatus.appleApps})
              </span>
              <span className="font-mono">
                Fetched {data.fetchedAt.slice(0, 16).replace("T", " ")} UTC
              </span>
            </div>
          )}
        </>
        )
      ) : worstLoading && !worstData ? (
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-8 text-xs text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin text-rose-700" aria-hidden="true" />
          <span>Scanning live 1★–2★ app reviews, lowest-rated apps, failed web launches &amp; low-search keywords...</span>
        </div>
      ) : (
        <>
          {/* WORST TAB 1: 1★–2★ APP REVIEWS (TOP 25) */}
          {activeWorstTab === "worstReviews" && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(worstData?.worstReviews ?? []).length === 0 ? (
                <Card className="sm:col-span-2 lg:col-span-3">
                  <CardContent className="p-6 text-xs text-slate-600">
                    No live 1★–2★ app reviews returned right now. Click Refresh or switch country.
                  </CardContent>
                </Card>
              ) : (
                worstData!.worstReviews.map((rev) => (
                  <Card key={rev.id} className="flex flex-col justify-between">
                    <CardContent className="flex h-full flex-col justify-between gap-3 p-4">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold text-slate-400">
                            #{rev.rank}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <Badge variant="outline" className="border-rose-200 bg-rose-50 font-mono text-[10px] text-rose-800">
                              {"★".repeat(rev.stars)} ({rev.stars}/5)
                            </Badge>
                            <Badge variant="secondary" className="text-[10px]">
                              {rev.platform}
                            </Badge>
                          </div>
                        </div>
                        <h2 className="mt-1.5 text-sm font-semibold text-slate-900">
                          {rev.appName}
                        </h2>
                        <p className="mt-1.5 line-clamp-4 text-xs leading-relaxed text-slate-600">
                          &ldquo;{rev.reviewText}&rdquo;
                        </p>
                        {rev.date && (
                          <p className="mt-1.5 font-mono text-[10px] text-slate-400">
                            {rev.source} · {rev.date}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                        <a
                          href={rev.storeUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-[36px] items-center gap-1 text-xs font-medium text-slate-600 hover:text-blue-700"
                        >
                          <span>Store page</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                        <Link
                          href={buildValidateHref(activeCountryCode, `Fix ${rev.appName} complaint: ${rev.reviewText.slice(0, 75)}`)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800"
                        >
                          <span>Validate fix</span>
                          <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          )}

          {/* WORST TAB 2: WORST / LOW-RATED APPS (TOP 25) */}
          {activeWorstTab === "worstApps" && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(worstData?.worstApps ?? []).length === 0 ? (
                <Card className="sm:col-span-2 lg:col-span-3">
                  <CardContent className="p-6 text-xs text-slate-600">
                    No low-rated app records returned right now. Click Refresh or switch country.
                  </CardContent>
                </Card>
              ) : (
                worstData!.worstApps.map((app) => (
                  <Card key={app.id} className="flex flex-col justify-between">
                    <CardContent className="flex h-full flex-col justify-between gap-3 p-4">
                      <div>
                        <div className="flex items-start gap-3">
                          {app.iconUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={app.iconUrl}
                              alt=""
                              className="h-11 w-11 shrink-0 rounded-xl border border-slate-200 object-cover"
                            />
                          ) : (
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 font-mono text-xs font-bold text-slate-500">
                              #{app.rank}
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[11px] font-bold text-slate-400">
                                #{app.rank}
                              </span>
                              <Badge
                                variant="outline"
                                className={`font-mono text-[10px] ${
                                  app.rating < 3.8
                                    ? "border-rose-200 bg-rose-50 text-rose-800"
                                    : "border-amber-200 bg-amber-50 text-amber-800"
                                }`}
                              >
                                {app.ratingLabel}
                              </Badge>
                              <Badge variant="secondary" className="text-[10px]">
                                {app.platform}
                              </Badge>
                            </div>
                            <h2 className="mt-1 truncate text-sm font-semibold text-slate-900">
                              {app.name}
                            </h2>
                            <p className="truncate text-xs text-slate-500">{app.developer}</p>
                          </div>
                        </div>
                        <p className="mt-2.5 text-xs text-slate-600">{app.painSignal}</p>
                      </div>
                      <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                        <a
                          href={app.storeUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-[36px] items-center gap-1 text-xs font-medium text-slate-600 hover:text-blue-700"
                        >
                          <span>Google Play</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                        <Link
                          href={buildValidateHref(activeCountryCode, `Better alternative to ${app.name}`)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800"
                        >
                          <span>Validate gap</span>
                          <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          )}

          {/* WORST TAB 3: WORST WEB & SAAS IDEAS (TOP 25) */}
          {activeWorstTab === "worstWebIdeas" && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(worstData?.worstWebIdeas ?? []).length === 0 ? (
                <Card className="sm:col-span-2 lg:col-span-3">
                  <CardContent className="p-6 text-xs text-slate-600">
                    No failed or zero-traction web launches returned right now.
                  </CardContent>
                </Card>
              ) : (
                worstData!.worstWebIdeas.map((item) => (
                  <Card key={item.id} className="flex flex-col justify-between">
                    <CardContent className="flex h-full flex-col justify-between gap-3 p-4">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold text-slate-400">
                            #{item.rank}
                          </span>
                          <Badge
                            variant="outline"
                            className={`text-[10px] ${
                              item.category === "Failed / Post-Mortem"
                                ? "border-rose-200 bg-rose-50 text-rose-800"
                                : "border-amber-200 bg-amber-50 text-amber-800"
                            }`}
                          >
                            {item.signalBadge}
                          </Badge>
                        </div>
                        <h2 className="mt-1.5 line-clamp-2 text-sm font-semibold text-slate-900">
                          {item.title}
                        </h2>
                        <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                          {item.subtitle}
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                        <a
                          href={item.discussionUrl || item.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-[36px] items-center gap-1 text-xs font-medium text-slate-600 hover:text-blue-700"
                        >
                          <span>Source</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                        <Link
                          href={buildValidateHref(activeCountryCode, item.title)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800"
                        >
                          <span>Validate pivot</span>
                          <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          )}

          {/* WORST TAB 4: LOW-SEARCH / COLD KEYWORDS (TOP 25) */}
          {activeWorstTab === "lowSearchKeywords" && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(worstData?.lowSearchKeywords ?? []).length === 0 ? (
                <Card className="sm:col-span-2 lg:col-span-3">
                  <CardContent className="p-6 text-xs text-slate-600">
                    No low-search or long-tail keywords returned right now.
                  </CardContent>
                </Card>
              ) : (
                worstData!.lowSearchKeywords.map((kw) => (
                  <Card key={kw.id} className="flex flex-col justify-between">
                    <CardContent className="flex h-full flex-col justify-between gap-3 p-4">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold text-slate-400">
                            #{kw.rank}
                          </span>
                          <Badge variant="outline" className="text-[10px]">
                            {kw.tailTier}
                          </Badge>
                        </div>
                        <h2 className="mt-1.5 text-sm font-semibold text-slate-900">
                          {kw.keyword}
                        </h2>
                        <p className="mt-1 text-xs text-slate-600">{kw.reason}</p>
                        <p className="mt-1.5 font-mono text-[10px] text-slate-400">
                          {kw.source} · {kw.wordCount} words
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                        <a
                          href={kw.searchUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-[36px] items-center gap-1 text-xs font-medium text-slate-600 hover:text-blue-700"
                        >
                          <span>Check SERP</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                        <Link
                          href={buildValidateHref(activeCountryCode, kw.keyword)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800"
                        >
                          <span>Validate keyword</span>
                          <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          )}

          {/* Worst Signals Provenance Footer */}
          {worstData && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-[11px] text-slate-500">
              <span>
                Live gap feeds: 1★–2★ Reviews ({worstData.sourceStatus.worstReviews}) · Low-Rated Apps ({worstData.sourceStatus.worstApps}) · Failed/Zero-Traction Web ({worstData.sourceStatus.worstWebIdeas}) · Low-Search Keywords ({worstData.sourceStatus.lowSearchKeywords})
              </span>
              <span className="font-mono">
                Fetched {worstData.fetchedAt.slice(0, 16).replace("T", " ")} UTC
              </span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
