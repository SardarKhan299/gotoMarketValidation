import type { Metadata } from "next";
import Link from "next/link";
import {
  ALL_COUNTRY_LIST,
  TIER1_COUNTRY_LIST,
  TIER2_COUNTRY_LIST,
  TIER3_COUNTRY_LIST,
  TIER4_COUNTRY_LIST,
} from "@/db/seedCountryPacks";
import {
  BENCHMARK_FRESHNESS_POLICY_DAYS,
  BENCHMARK_LAST_UPDATED_ISO,
  getMarketCostBenchmark,
} from "@/lib/engine/marketingEconomics";
import { SHORT_CODE_TO_SEO_SLUG, getSiteUrl } from "@/lib/seo/siteConfig";
import { ArrowLeft, ArrowRight, Globe, Info, Play } from "lucide-react";

export const metadata: Metadata = {
  title: `All ${ALL_COUNTRY_LIST.length} Tier-1 to Tier-4 Markets — Acquisition & Validation Directory`,
  description: `Browse country-specific SaaS & mobile app planning benchmarks, SEO CPC, iOS/Android CPI, and Gate 2 validation sprints across ${ALL_COUNTRY_LIST.length} Tier-1, Tier-2, Tier-3, and Tier-4 markets.`,
  alternates: {
    canonical: `${getSiteUrl()}/markets`,
  },
};

function MarketDirectoryGrid({
  title,
  subtitle,
  badgeClass,
  tierLabel,
  countries,
}: {
  title: string;
  subtitle: string;
  badgeClass: string;
  tierLabel: string;
  countries: typeof TIER1_COUNTRY_LIST;
}) {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          <p className="mt-0.5 text-xs text-slate-600">{subtitle}</p>
        </div>
        <span
          className={`rounded-md border px-2.5 py-1 font-mono text-[11px] font-semibold ${badgeClass}`}
        >
          {countries.length} {tierLabel}
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {countries.map((pack) => {
          const benchmark = getMarketCostBenchmark(pack.code);
          const slug = SHORT_CODE_TO_SEO_SLUG[pack.code.toLowerCase()];
          return (
            <article
              key={pack.code}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 transition hover:border-slate-300"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                    {pack.code}
                  </span>
                  <span className="font-mono text-[11px] text-slate-600">
                    {pack.currency} · gl={pack.gl}
                  </span>
                </div>
                <h3 className="mt-2.5 text-sm font-semibold text-slate-900">
                  {pack.name}
                </h3>
                <p className="text-[11px] text-slate-600">
                  {pack.region} · {pack.language}
                </p>

                <dl className="mt-3 grid grid-cols-2 gap-2 rounded-lg border border-slate-100 bg-slate-50/80 p-2.5 text-[11px]">
                  <div>
                    <dt className="text-slate-500">Search CPC</dt>
                    <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                      {benchmark.avgSearchCpc}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Gate 2 Test</dt>
                    <dd className="font-mono font-semibold text-emerald-700 tabular-nums">
                      {benchmark.minGate2ValidationSprintCost}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">iOS / Android CPI</dt>
                    <dd className="font-mono font-medium text-slate-800 tabular-nums">
                      {benchmark.avgIosCpi.replace(" / install", "")} /{" "}
                      {benchmark.avgAndroidCpi.replace(" / install", "")}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">1k Paid / Blended</dt>
                    <dd className="font-mono font-medium text-slate-800 tabular-nums">
                      {benchmark.paid1000InstallsCost} /{" "}
                      {benchmark.blended1000InstallsCost}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-4 flex items-center gap-2 pt-1">
                {slug && (
                  <Link
                    href={`/markets/${slug}`}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 transition hover:bg-slate-50"
                  >
                    <span>Brief</span>
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </Link>
                )}
                <Link
                  href={`/?country=${pack.code}`}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white transition hover:bg-slate-800"
                >
                  <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                  <span>Research</span>
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export default function MarketsDirectoryPage() {
  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <Link
            href="/"
            className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Workspace</span>
          </Link>
          <div className="mt-1.5 flex items-center gap-2">
            <Globe className="h-5 w-5 text-blue-700" aria-hidden="true" />
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Global Market Intelligence Directory ({ALL_COUNTRY_LIST.length} Countries)
            </h1>
          </div>
          <p className="mt-1 max-w-3xl text-sm text-slate-600">
            Country-locked acquisition planning benchmarks, native discovery channels, and dynamic live search readiness across all {TIER1_COUNTRY_LIST.length} Tier-1, {TIER2_COUNTRY_LIST.length} Tier-2, {TIER3_COUNTRY_LIST.length} Tier-3, and {TIER4_COUNTRY_LIST.length} Tier-4 markets.
          </p>
        </div>

        <Link
          href="/"
          className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white transition hover:bg-slate-800"
        >
          <span>Open Research Workspace</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-700">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
        <div>
          <span className="font-semibold text-slate-900">
            Benchmark Classification: Third-Party Planning Estimates (2026-Q4)
          </span>{" "}
          · Updated <span className="font-mono">{BENCHMARK_LAST_UPDATED_ISO}</span> ({BENCHMARK_FRESHNESS_POLICY_DAYS}-day freshness policy). Paid vs Blended 1,000-install estimates are shown separately; always run a 14-day Gate 2 smoke test to confirm measured conversion rates.
        </div>
      </div>

      <MarketDirectoryGrid
        title="Tier-1 High-ARPU Innovation & Compliance Markets"
        subtitle="Developed North American, European, APAC, and GCC economies with high B2B SaaS willingness-to-pay."
        badgeClass="border-blue-200 bg-blue-50 text-blue-800"
        tierLabel="Tier-1 Markets"
        countries={TIER1_COUNTRY_LIST}
      />

      <MarketDirectoryGrid
        title="Tier-2 High-Growth Emerging SaaS & Mobile Markets"
        subtitle="Digitizing economies across Southern/Eastern Europe, APAC, LATAM, and MENA with mandatory e-invoicing & lower CPI."
        badgeClass="border-indigo-200 bg-indigo-50 text-indigo-800"
        tierLabel="Tier-2 Markets"
        countries={TIER2_COUNTRY_LIST}
      />

      <MarketDirectoryGrid
        title="Tier-3 Fast-Growing Digital & Regional SaaS Hubs"
        subtitle="Rapidly scaling Southeast Asian, LATAM, and Central European SaaS markets anchored by local QR payments and fiscal APIs."
        badgeClass="border-amber-200 bg-amber-50 text-amber-800"
        tierLabel="Tier-3 Markets"
        countries={TIER3_COUNTRY_LIST}
      />

      <MarketDirectoryGrid
        title="Tier-4 Frontier & High-Volume Mobile-First Markets"
        subtitle="Ultra-low CPI mobile-first growth economies across South Asia, Africa, MENA, and Andean LATAM with strong fintech wedges."
        badgeClass="border-emerald-200 bg-emerald-50 text-emerald-800"
        tierLabel="Tier-4 Markets"
        countries={TIER4_COUNTRY_LIST}
      />
    </div>
  );
}
