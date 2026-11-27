"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Info } from "lucide-react";
import { MARKET_CAPABILITY_BY_CODE } from "@/lib/capabilities/markets";
import { SCORING_RULE_VERSION } from "@/lib/engine/evaluateBatch";
import { getMarketCostBenchmark } from "@/lib/engine/marketingEconomics";
import { SHORT_CODE_TO_SEO_SLUG } from "@/lib/seo/siteConfig";

type InspectorTab = "costs" | "sources" | "scoring";

export function MarketInspectorPanel({
  countryCode,
}: {
  countryCode: string;
}) {
  const [tab, setTab] = useState<InspectorTab>("costs");
  const pack = MARKET_CAPABILITY_BY_CODE[countryCode] ?? MARKET_CAPABILITY_BY_CODE.US;
  const cost = getMarketCostBenchmark(pack.code);
  const seoSlug = SHORT_CODE_TO_SEO_SLUG[pack.code.toLowerCase()];

  return (
    <aside
      aria-label="Selected market benchmark and methodology inspector"
      className="rounded-xl border border-slate-200 bg-white"
    >
      <div className="border-b border-slate-200 px-5 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-600">
              Market Inspector · Tier-{pack.tier}
            </p>
            <h3 className="mt-0.5 text-sm font-semibold text-slate-900">
              {pack.name} ({pack.code}) · {pack.currency}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-700">
              {pack.language}
            </span>
            {seoSlug && (
              <Link
                href={`/markets/${seoSlug}`}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-blue-700 hover:bg-slate-50"
              >
                <span>Market brief</span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Market inspector sections"
          className="mt-3 flex gap-4 text-xs"
        >
          {(
            [
              { id: "costs", label: "Costs & CPI" },
              { id: "sources", label: "Sources" },
              { id: "scoring", label: "Scoring methodology" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`min-h-[44px] border-b-2 font-semibold transition ${
                tab === item.id
                  ? "border-blue-700 text-blue-700"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div role="tabpanel" className="p-5 text-xs">
        {tab === "costs" && (
          <div className="space-y-4">
            {/* Provenance & Freshness Banner */}
            <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-700">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
              <div>
                <div className="font-semibold text-slate-900">
                  {cost.provenance?.observedVsEstimatedLabel ?? "Third-Party Planning Estimate"}{" "}
                  · {cost.provenance?.period ?? "2026-Q4"}
                </div>
                <div className="mt-0.5 text-slate-600">
                  Updated {cost.provenance?.lastUpdated ?? "2026-11-01"} ({cost.provenance?.isStale ? "Stale — review needed" : "Within 90-day freshness window"}). Not live ad-account telemetry.
                </div>
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-slate-200 p-3">
                <dt className="text-[11px] text-slate-600">Google Search CPC ({cost.currency})</dt>
                <dd className="mt-1 font-mono text-sm font-bold text-slate-900 tabular-nums">
                  {cost.avgSearchCpc}
                </dd>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <dt className="text-[11px] text-slate-600">Monthly Launch Budget</dt>
                <dd className="mt-1 font-mono text-sm font-bold text-slate-900 tabular-nums">
                  {cost.recommendedMonthlyLaunchBudget}
                </dd>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <dt className="text-[11px] text-slate-600">iOS App Store CPI</dt>
                <dd className="mt-1 font-mono text-sm font-bold text-slate-900 tabular-nums">
                  {cost.avgIosCpi}
                </dd>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <dt className="text-[11px] text-slate-600">Android Google Play CPI</dt>
                <dd className="mt-1 font-mono text-sm font-bold text-slate-900 tabular-nums">
                  {cost.avgAndroidCpi}
                </dd>
              </div>
            </dl>

            <dl className="divide-y divide-slate-100 border-t border-slate-200 pt-2">
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-600">1,000 Paid Mobile Installs</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                  {cost.paid1000InstallsCost ?? cost.costPer1000MobileInstalls}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-600">1,000 Blended Installs (w/ ASO)</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                  {cost.blended1000InstallsCost ?? cost.costPer1000MobileInstalls}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-600">14-Day Gate 2 Smoke Test</dt>
                <dd className="font-mono font-semibold text-emerald-700 tabular-nums">
                  {cost.minGate2ValidationSprintCost}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-600">B2B Social CPM</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                  {cost.avgB2bSocialCpm}
                </dd>
              </div>
              <div className="py-2.5">
                <dt className="text-[11px] text-slate-600">Localization &amp; Payment Trust</dt>
                <dd className="mt-0.5 text-slate-800">
                  {cost.localPaymentAndTrustRequirements} ({cost.localizationAndComplianceSetupCost})
                </dd>
              </div>
            </dl>
          </div>
        )}

        {tab === "sources" && (
          <div className="space-y-3 text-slate-700">
            <p className="leading-relaxed">
              Every scan queries live public endpoints pinned to{" "}
              <span className="font-mono font-semibold text-slate-900">
                gl={pack.gl} · hl={pack.hl} · iso2={pack.iso2}
              </span>
              . No static or pre-populated URLs are stored in country packs.
            </p>
            <ul className="space-y-2 border-t border-slate-100 pt-3 text-[11px]">
              <li>
                <strong className="text-slate-900">Class A (Observed User Pain):</strong>{" "}
                Reddit/PullPush, Hacker News Algolia, StackExchange, GitHub Issues, Apple Customer Reviews RSS (/{pack.appStoreCountryCode}/), Google Play &amp; F-Droid.
              </li>
              <li>
                <strong className="text-slate-900">Class B (Regulatory &amp; Policy):</strong>{" "}
                Geo-locked Google News RSS for national tax/privacy regulators, Apple/Android developer policy feeds, EUR-Lex (where applicable).
              </li>
              <li>
                <strong className="text-slate-900">Class C (Official Macro Data):</strong>{" "}
                World Bank Open Data API v2 ({pack.iso2}), Wikipedia Action API, Eurostat / ONS UK / Data.gov.
              </li>
              <li>
                <strong className="text-slate-900">Class D (Competitor Landscape):</strong>{" "}
                Live App Store / F-Droid / HN / GitHub competitor lookups per Top-5 theme (plus Serper when configured).
              </li>
            </ul>
          </div>
        )}

        {tab === "scoring" && (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between text-[11px] text-slate-600">
              <span>Deterministic Weighted Formula</span>
              <span className="rounded bg-slate-100 px-2 py-0.5 font-mono font-semibold text-slate-800">
                Rule v{SCORING_RULE_VERSION}
              </span>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] text-slate-900">
              (Pain × 5) + (WTP × 4) + (Frequency × 3) + (Whitespace × 3) + (Organic × 3) + (Urgency × 2)
            </div>
            <dl className="divide-y divide-slate-100 text-[11px]">
              <div className="flex justify-between py-2">
                <dt className="font-semibold text-emerald-700">Tier 1 Go</dt>
                <dd className="font-mono font-semibold text-slate-900">&gt; 70 / 100</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="font-semibold text-amber-700">Tier 2 Hold</dt>
                <dd className="font-mono font-semibold text-slate-900">50 – 70 / 100</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="font-semibold text-rose-700">No-Go</dt>
                <dd className="font-mono font-semibold text-slate-900">&lt;= 49 / 100</dd>
              </div>
            </dl>
            <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-[11px] text-amber-950">
              <div className="font-semibold">Automatic Kill-Switches (Capped at 49):</div>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-amber-900">
                <li>Kill-Switch 1: Organic channel score === 1</li>
                <li>Kill-Switch 2: Unauthorized legal, tax, or medical liability risk</li>
                <li>Missing-data policy: Unobserved dimensions default to 1/5 (never inflated)</li>
              </ul>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
