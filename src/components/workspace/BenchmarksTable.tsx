"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronRight, Search } from "lucide-react";
import { ALL_CAPABILITY_MARKETS, type MarketCapability } from "@/lib/capabilities/markets";
import { getMarketCostBenchmark } from "@/lib/engine/marketingEconomics";
import { SHORT_CODE_TO_SEO_SLUG } from "@/lib/seo/siteConfig";
import { cn, flagEmoji } from "@/lib/utils";
import { DataTable, type ColumnDef } from "@/components/ui/data-table";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState } from "@/components/ui/StateViews";

type Row = { cap: MarketCapability; bench: ReturnType<typeof getMarketCostBenchmark> };
type SortKey = "name" | "tier";
type TierFilter = "all" | 1 | 2 | 3 | 4;

const PAGE_SIZE = 10;
const TIERS: TierFilter[] = ["all", 1, 2, 3, 4];
const ALL_ROWS: Row[] = ALL_CAPABILITY_MARKETS.map((cap) => ({ cap, bench: getMarketCostBenchmark(cap.code) }));

const SORTERS: Record<SortKey, (a: Row, b: Row) => number> = {
  name: (a, b) => a.cap.name.localeCompare(b.cap.name),
  tier: (a, b) => a.cap.tier - b.cap.tier || a.cap.name.localeCompare(b.cap.name),
};

const perInstall = (v: string) => v.replace(" / install", "");

type Metric = {
  id: string;
  label: string;
  /** One or two values; two render stacked with their sub-labels. */
  values: (r: Row) => { label?: string; value: string; strong?: boolean }[];
};

/** Single source for cost columns — used by the table and mobile cards. */
const METRICS: Metric[] = [
  { id: "cpc", label: "Search CPC", values: (r) => [{ value: r.bench.avgSearchCpc }] },
  {
    id: "cpi",
    label: "CPI",
    values: (r) => [
      { label: "iOS", value: perInstall(r.bench.avgIosCpi) },
      { label: "Android", value: perInstall(r.bench.avgAndroidCpi) },
    ],
  },
  {
    id: "installs",
    label: "1k installs",
    values: (r) => [
      { label: "Paid", value: r.bench.paid1000InstallsCost ?? "—" },
      { label: "Blended", value: r.bench.blended1000InstallsCost ?? "—", strong: true },
    ],
  },
  { id: "gate2", label: "Gate 2 test", values: (r) => [{ value: r.bench.minGate2ValidationSprintCost }] },
];

function MetricValues({ items }: { items: ReturnType<Metric["values"]> }) {
  return (
    <div className="space-y-0.5">
      {items.map((it, i) => (
        <div key={i} className="flex items-baseline gap-1.5 tabular-nums">
          {it.label && <span className="w-12 shrink-0 text-[11px] text-slate-400">{it.label}</span>}
          <span className={cn(it.strong ? "font-semibold text-emerald-700" : "text-slate-800")}>{it.value}</span>
        </div>
      ))}
    </div>
  );
}

function SortHeader({ label, k, sortKey, asc, onSort }: { label: string; k: SortKey; sortKey: SortKey; asc: boolean; onSort: (k: SortKey) => void }) {
  const active = sortKey === k;
  const Icon = !active ? ArrowUpDown : asc ? ArrowUp : ArrowDown;
  return (
    <button
      type="button"
      onClick={() => onSort(k)}
      className={cn("-ml-1.5 inline-flex items-center gap-1 rounded px-1.5 py-1 uppercase hover:bg-slate-200/60 hover:text-slate-900", active && "text-slate-900")}
    >
      {label}
      <Icon className="h-3 w-3" aria-hidden="true" />
    </button>
  );
}

function CountryCell({ cap }: { cap: MarketCapability }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="text-xl leading-none" aria-hidden="true">{flagEmoji(cap.iso2)}</span>
      <div className="min-w-0">
        <p className="truncate font-medium text-slate-900">{cap.name}</p>
        <p className="text-[11px] text-slate-500">
          Tier {cap.tier} · <span className="font-mono">{cap.currency}</span>
        </p>
      </div>
    </div>
  );
}

function BriefLink({ cap, block = false }: { cap: MarketCapability; block?: boolean }) {
  const slug = SHORT_CODE_TO_SEO_SLUG[cap.code.toLowerCase()];
  if (!slug) return null;
  return (
    <Link
      href={`/markets/${slug}`}
      className={cn(
        "inline-flex items-center gap-0.5 rounded-md text-xs font-medium text-slate-600 transition hover:text-blue-700",
        block ? "mt-3 min-h-[40px] w-full justify-center border border-slate-200 hover:bg-slate-50" : "px-2 py-1 hover:bg-slate-100"
      )}
    >
      Brief
      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
    </Link>
  );
}

/** Pass `tier` to lock the table to one tier (hides the tier filter). */
export function BenchmarksTable({ tier }: { tier?: 1 | 2 | 3 | 4 } = {}) {
  const [query, setQuery] = useState("");
  const [tierFilter, setTierFilter] = useState<TierFilter>(tier ?? "all");
  const [sortKey, setSortKey] = useState<SortKey>("tier");
  const [sortAsc, setSortAsc] = useState(true);
  const [page, setPage] = useState(1);

  const tierCounts = useMemo(() => {
    const counts: Record<string, number> = { all: ALL_ROWS.length };
    for (const r of ALL_ROWS) counts[r.cap.tier] = (counts[r.cap.tier] ?? 0) + 1;
    return counts;
  }, []);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = ALL_ROWS.filter(({ cap }) => {
      if (tierFilter !== "all" && cap.tier !== tierFilter) return false;
      return !q || [cap.code, cap.name, cap.currency, cap.region].some((v) => v.toLowerCase().includes(q));
    });
    const sorter = SORTERS[sortKey];
    return filtered.sort((a, b) => (sortAsc ? sorter(a, b) : -sorter(a, b)));
  }, [query, tierFilter, sortKey, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  useEffect(() => setPage(1), [query, tierFilter, sortKey, sortAsc]);
  const pageRows = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const from = (page - 1) * PAGE_SIZE + 1;
  const to = from + pageRows.length - 1;

  const onSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((v) => !v);
    else {
      setSortKey(key);
      setSortAsc(true);
    }
  };
  const sort = { sortKey, asc: sortAsc, onSort };

  const columns: ColumnDef<Row>[] = [
    { id: "country", header: <SortHeader label="Country" k="name" {...sort} />, className: "pl-4", cell: (r) => <CountryCell cap={r.cap} /> },
    ...METRICS.map((m) => ({ id: m.id, header: m.label, cell: (r: Row) => <MetricValues items={m.values(r)} /> })),
    { id: "brief", header: <span className="sr-only">Market brief</span>, className: "pr-3 text-right", cell: (r) => <BriefLink cap={r.cap} /> },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <label htmlFor="benchmark-search" className="sr-only">Filter country benchmarks</label>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            id="benchmark-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search country, currency or region"
            className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-600/10"
          />
        </div>
        {!tier && (
        <div role="group" aria-label="Filter by tier" className="inline-flex self-start rounded-lg bg-slate-100 p-0.5">
            {TIERS.map((t) => {
              const active = tierFilter === t;
              return (
                <button
                  key={String(t)}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setTierFilter(t)}
                  className={cn(
                    "inline-flex h-9 items-center gap-1 rounded-md px-2.5 text-xs font-medium transition",
                    active ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-900"
                  )}
                >
                  {t === "all" ? "All" : `T${t}`}
                  <span className={cn("text-[10px]", active ? "text-blue-600" : "text-slate-400")}>{tierCounts[t]}</span>
                </button>
              );
            })}
        </div>
        )}
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="No markets match your filters"
          description="Try a different search or tier."
          actionLabel="Clear filters"
          onAction={() => {
            setQuery("");
            setTierFilter(tier ?? "all");
          }}
        />
      ) : (
        <>
          {/* Mobile cards */}
          <div className="grid gap-2.5 md:hidden">
            {pageRows.map((r) => (
              <article key={r.cap.code} className="rounded-xl border border-slate-200 bg-white p-3.5 text-[13px]">
                <CountryCell cap={r.cap} />
                <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2.5 border-t border-slate-100 pt-3">
                  {METRICS.map((m) => (
                    <div key={m.id}>
                      <dt className="mb-0.5 text-[11px] font-medium uppercase tracking-wide text-slate-400">{m.label}</dt>
                      <dd><MetricValues items={m.values(r)} /></dd>
                    </div>
                  ))}
                </dl>
                <BriefLink cap={r.cap} block />
              </article>
            ))}
          </div>

          {/* Desktop table */}
          <DataTable dense className="hidden md:block" columns={columns} rows={pageRows} getRowId={(r) => r.cap.code} />

          <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
            <p className="text-xs text-slate-500">
              Showing <span className="font-medium text-slate-900">{from}–{to}</span> of{" "}
              <span className="font-medium text-slate-900">{rows.length}</span> markets
            </p>
            <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
          </div>
        </>
      )}
    </div>
  );
}
