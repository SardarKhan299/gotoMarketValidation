"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpDown, Info, Search } from "lucide-react";
import { ALL_CAPABILITY_MARKETS } from "@/lib/capabilities/markets";
import {
  BENCHMARK_FRESHNESS_POLICY_DAYS,
  BENCHMARK_LAST_UPDATED_ISO,
  getMarketCostBenchmark,
} from "@/lib/engine/marketingEconomics";
import { SHORT_CODE_TO_SEO_SLUG } from "@/lib/seo/siteConfig";

interface BenchmarksTableProps {
  onSelectMarketForResearch: (countryCode: string) => void;
}

type SortKey = "code" | "name" | "tier" | "currency";

export function BenchmarksTable({
  onSelectMarketForResearch,
}: BenchmarksTableProps) {
  const [query, setQuery] = useState("");
  const [tierFilter, setTierFilter] = useState<"all" | 1 | 2 | 3 | 4>("all");
  const [sortKey, setSortKey] = useState<SortKey>("tier");
  const [sortAsc, setSortAsc] = useState(true);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const enriched = ALL_CAPABILITY_MARKETS.map((cap) => ({
      cap,
      bench: getMarketCostBenchmark(cap.code),
    })).filter(({ cap }) => {
      if (tierFilter !== "all" && cap.tier !== tierFilter) return false;
      if (!q) return true;
      return (
        cap.code.toLowerCase().includes(q) ||
        cap.name.toLowerCase().includes(q) ||
        cap.currency.toLowerCase().includes(q) ||
        cap.region.toLowerCase().includes(q)
      );
    });

    enriched.sort((a, b) => {
      let cmp = 0;
      if (sortKey === "tier") {
        cmp = a.cap.tier - b.cap.tier || a.cap.name.localeCompare(b.cap.name);
      } else if (sortKey === "code") {
        cmp = a.cap.code.localeCompare(b.cap.code);
      } else if (sortKey === "currency") {
        cmp = a.cap.currency.localeCompare(b.cap.currency);
      } else {
        cmp = a.cap.name.localeCompare(b.cap.name);
      }
      return sortAsc ? cmp : -cmp;
    });

    return enriched;
  }, [query, tierFilter, sortKey, sortAsc]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((v) => !v);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  return (
    <div className="space-y-4">
      {/* Explicit Provenance & Freshness Notice */}
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 text-xs">
        <div className="flex items-start gap-2.5">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
          <div>
            <div className="font-semibold text-slate-900">
              Benchmark Provenance: Third-Party Industry Planning Estimates (2026-Q4)
            </div>
            <p className="mt-0.5 text-slate-600">
              Last updated <span className="font-mono font-medium text-slate-800">{BENCHMARK_LAST_UPDATED_ISO}</span> · Freshness policy: {BENCHMARK_FRESHNESS_POLICY_DAYS} days · Paid vs Blended 1,000-install budgets separated (Blended assumes ~50% organic ASO share). Validate conversion rates with a 14-day Gate 2 test before scaling spend.
            </p>
          </div>
        </div>
      </div>

      {/* Filter & Sort Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-[240px] flex-1">
          <label htmlFor="benchmark-search" className="sr-only">
            Filter country benchmarks
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          />
          <input
            id="benchmark-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter 50 markets by country, ISO code, currency, or region..."
            className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-500 focus:border-blue-700 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {(["all", 1, 2, 3, 4] as const).map((t) => (
            <button
              key={String(t)}
              type="button"
              aria-pressed={tierFilter === t}
              onClick={() => setTierFilter(t)}
              className={`min-h-[44px] rounded-lg border px-3 font-semibold transition ${
                tierFilter === t
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {t === "all" ? "All (50)" : `Tier-${t}`}
            </button>
          ))}
        </div>
      </div>

      {/* Mobile Responsive Cards (< md) — Zero Horizontal Scroll Forced */}
      <div className="grid gap-3 md:hidden">
        {rows.map(({ cap, bench }) => {
          const slug = SHORT_CODE_TO_SEO_SLUG[cap.code.toLowerCase()];
          return (
            <article
              key={cap.code}
              className="rounded-xl border border-slate-200 bg-white p-4 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="mr-2 rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                    {cap.code}
                  </span>
                  <span className="font-semibold text-slate-900">{cap.name}</span>
                </div>
                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700">
                  T{cap.tier} · {bench.currency}
                </span>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
                <div>
                  <dt className="text-[11px] text-slate-500">Search CPC</dt>
                  <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                    {bench.avgSearchCpc}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-500">iOS / Android CPI</dt>
                  <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                    {bench.avgIosCpi.replace(" / install", "")} / {bench.avgAndroidCpi.replace(" / install", "")}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-500">1k Paid Installs</dt>
                  <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                    {bench.paid1000InstallsCost}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-500">1k Blended Installs</dt>
                  <dd className="font-mono font-semibold text-emerald-700 tabular-nums">
                    {bench.blended1000InstallsCost}
                  </dd>
                </div>
              </dl>
              <div className="mt-3 flex items-center gap-2 pt-1">
                {slug && (
                  <Link
                    href={`/markets/${slug}`}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-lg border border-slate-300 bg-white px-3 font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    Market brief
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => onSelectMarketForResearch(cap.code)}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-lg bg-slate-900 px-3 font-semibold text-white hover:bg-slate-800"
                >
                  Research {cap.code}
                </button>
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
                <th scope="col" className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleSort("name")}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    <span>Country</span>
                    <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                </th>
                <th scope="col" className="px-3 py-3">
                  <button
                    type="button"
                    onClick={() => toggleSort("tier")}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    <span>Tier / ISO</span>
                    <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                </th>
                <th scope="col" className="px-3 py-3">Search CPC</th>
                <th scope="col" className="px-3 py-3">iOS CPI</th>
                <th scope="col" className="px-3 py-3">Android CPI</th>
                <th scope="col" className="px-3 py-3">1k Paid Installs</th>
                <th scope="col" className="px-3 py-3">1k Blended</th>
                <th scope="col" className="px-3 py-3">Gate 2 Test</th>
                <th scope="col" className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map(({ cap, bench }) => {
                const slug = SHORT_CODE_TO_SEO_SLUG[cap.code.toLowerCase()];
                return (
                  <tr key={cap.code} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-800">
                        {cap.code}
                      </span>
                      {cap.name}
                    </td>
                    <td className="px-3 py-3 font-mono text-[11px] text-slate-600">
                      T{cap.tier} · {bench.currency}
                    </td>
                    <td className="px-3 py-3 font-mono text-slate-800 tabular-nums">
                      {bench.avgSearchCpc}
                    </td>
                    <td className="px-3 py-3 font-mono font-medium text-slate-900 tabular-nums">
                      {bench.avgIosCpi.replace(" / install", "")}
                    </td>
                    <td className="px-3 py-3 font-mono font-medium text-slate-900 tabular-nums">
                      {bench.avgAndroidCpi.replace(" / install", "")}
                    </td>
                    <td className="px-3 py-3 font-mono text-slate-800 tabular-nums">
                      {bench.paid1000InstallsCost}
                    </td>
                    <td className="px-3 py-3 font-mono font-semibold text-emerald-700 tabular-nums">
                      {bench.blended1000InstallsCost}
                    </td>
                    <td className="px-3 py-3 font-mono text-slate-800 tabular-nums">
                      {bench.minGate2ValidationSprintCost}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        {slug && (
                          <Link
                            href={`/markets/${slug}`}
                            className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-200 bg-white px-2.5 font-semibold text-blue-700 hover:bg-slate-50"
                          >
                            Brief
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => onSelectMarketForResearch(cap.code)}
                          className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-300 bg-white px-3 font-semibold text-slate-900 hover:bg-slate-50"
                        >
                          Research
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
