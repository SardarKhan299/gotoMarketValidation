"use client";

import React, { useMemo, useState } from "react";
import { Check, Search, X } from "lucide-react";
import {
  ALL_CAPABILITY_MARKETS,
  MARKET_CAPABILITY_BY_CODE,
  SUPPORTED_REGIONS,
  type MarketCapability,
} from "@/lib/capabilities/markets";

interface CountrySelectorProps {
  selectedCodes: string[];
  activeInspectorCode: string;
  onChangeSelectedCodes: (codes: string[]) => void;
  onInspectCountry: (code: string) => void;
}

export function CountrySelector({
  selectedCodes,
  activeInspectorCode,
  onChangeSelectedCodes,
  onInspectCountry,
}: CountrySelectorProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [tierFilter, setTierFilter] = useState<"all" | 1 | 2 | 3 | 4>("all");
  const [regionFilter, setRegionFilter] = useState<string>("all");

  const tierCounts = useMemo(
    () => ({
      all: ALL_CAPABILITY_MARKETS.length,
      1: ALL_CAPABILITY_MARKETS.filter((m) => m.tier === 1).length,
      2: ALL_CAPABILITY_MARKETS.filter((m) => m.tier === 2).length,
      3: ALL_CAPABILITY_MARKETS.filter((m) => m.tier === 3).length,
      4: ALL_CAPABILITY_MARKETS.filter((m) => m.tier === 4).length,
    }),
    []
  );

  const visibleMarkets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ALL_CAPABILITY_MARKETS.filter((m) => {
      if (tierFilter !== "all" && m.tier !== tierFilter) return false;
      if (regionFilter !== "all" && m.region !== regionFilter) return false;
      if (!q) return true;
      return (
        m.code.toLowerCase().includes(q) ||
        m.iso2.toLowerCase().includes(q) ||
        m.name.toLowerCase().includes(q) ||
        m.currency.toLowerCase().includes(q) ||
        m.region.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, tierFilter, regionFilter]);

  const toggleMarket = (market: MarketCapability) => {
    onInspectCountry(market.code);
    if (selectedCodes.includes(market.code)) {
      const next = selectedCodes.filter((c) => c !== market.code);
      onChangeSelectedCodes(next);
    } else {
      onChangeSelectedCodes([...selectedCodes, market.code]);
    }
  };

  const removeChip = (code: string) => {
    const next = selectedCodes.filter((c) => c !== code);
    onChangeSelectedCodes(next);
    if (activeInspectorCode === code && next.length > 0) {
      onInspectCountry(next[next.length - 1]);
    }
  };

  const selectVisible = () => {
    const merged = Array.from(
      new Set([...selectedCodes, ...visibleMarkets.map((m) => m.code)])
    );
    onChangeSelectedCodes(merged);
    if (visibleMarkets[0]) {
      onInspectCountry(visibleMarkets[0].code);
    }
  };

  const clearSelection = () => {
    onChangeSelectedCodes([]);
  };

  return (
    <div className="space-y-4">
      {/* Selected Markets Summary & Removable Chips */}
      <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div>
            <span className="font-semibold text-slate-900">
              Selected markets ({selectedCodes.length} of {ALL_CAPABILITY_MARKETS.length}):
            </span>{" "}
            <span className="text-slate-600">
              {selectedCodes.length === 0
                ? "Select at least one country below to run research."
                : selectedCodes.length === 1
                  ? "Single-country live scan mode (US is pre-selected by default; click any country to add or switch)."
                  : `Multi-country durable job mode (${selectedCodes.length} countries queued 1-by-1).`}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={selectVisible}
              disabled={visibleMarkets.length === 0}
              className="inline-flex min-h-[44px] items-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 transition hover:bg-slate-100 disabled:opacity-50"
            >
              Select visible ({visibleMarkets.length})
            </button>
            <button
              type="button"
              onClick={clearSelection}
              disabled={selectedCodes.length === 0}
              className="inline-flex min-h-[44px] items-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
            >
              Clear selection
            </button>
          </div>
        </div>

        {selectedCodes.length > 0 && (
          <div
            role="list"
            aria-label="Selected target countries"
            className="mt-3 flex flex-wrap gap-1.5"
          >
            {selectedCodes.map((code) => {
              const meta = MARKET_CAPABILITY_BY_CODE[code];
              const isInspecting = activeInspectorCode === code;
              return (
                <div
                  key={code}
                  role="listitem"
                  className={`inline-flex min-h-[36px] items-center gap-1 rounded-md border pl-2.5 pr-1 text-xs font-medium ${
                    isInspecting
                      ? "border-blue-700 bg-blue-50 text-blue-950"
                      : "border-slate-300 bg-white text-slate-800"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onInspectCountry(code)}
                    className="py-1 text-left hover:underline"
                    title={`Inspect ${meta?.name ?? code} costs & sources`}
                  >
                    <span className="font-mono font-bold">{code}</span>{" "}
                    <span className="text-slate-600">{meta?.name ?? code}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => removeChip(code)}
                    aria-label={`Remove ${meta?.name ?? code}`}
                    className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-500 transition hover:bg-slate-200 hover:text-slate-900"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Search + Region Filter Row */}
      <div className="grid gap-3 sm:grid-cols-12">
        <div className="relative sm:col-span-7">
          <label htmlFor="country-search-input" className="sr-only">
            Search countries by name, ISO code, currency, or region
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          />
          <input
            id="country-search-input"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search 50 countries by name, ISO code (NL, DE, US), or currency..."
            className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-500 focus:border-blue-700 focus:outline-none"
          />
        </div>

        <div className="sm:col-span-5">
          <label htmlFor="country-region-select" className="sr-only">
            Filter by region
          </label>
          <select
            id="country-region-select"
            aria-label="Filter countries by region"
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 focus:border-blue-700 focus:outline-none"
          >
            <option value="all">All regions ({ALL_CAPABILITY_MARKETS.length})</option>
            {SUPPORTED_REGIONS.map((region) => (
              <option key={region} value={region}>
                {region}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Accessible Tier Filter Buttons (44px min height) */}
      <div
        role="group"
        aria-label="Filter markets by tier"
        className="flex flex-wrap items-center gap-2 text-xs"
      >
        {(
          [
            { id: "all", label: `All Markets (${tierCounts.all})` },
            { id: 1, label: `Tier-1 (${tierCounts[1]})` },
            { id: 2, label: `Tier-2 (${tierCounts[2]})` },
            { id: 3, label: `Tier-3 (${tierCounts[3]})` },
            { id: 4, label: `Tier-4 (${tierCounts[4]})` },
          ] as const
        ).map((tab) => {
          const active = tierFilter === tab.id;
          return (
            <button
              key={String(tab.id)}
              type="button"
              aria-pressed={active}
              onClick={() => setTierFilter(tab.id)}
              className={`inline-flex min-h-[44px] items-center rounded-lg border px-3.5 font-semibold transition ${
                active
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Country Grid — Single Accessible Button per Tile (44x44px+ touch targets) */}
      {visibleMarkets.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-600">
          No supported markets match &ldquo;{searchQuery}&rdquo; under the current tier/region filters.
        </div>
      ) : (
        <div
          role="group"
          aria-label="Supported countries"
          className="grid max-h-[380px] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3 md:grid-cols-4"
        >
          {visibleMarkets.map((pack) => {
            const isSelected = selectedCodes.includes(pack.code);
            return (
              <button
                key={pack.code}
                type="button"
                aria-pressed={isSelected}
                onClick={() => toggleMarket(pack)}
                className={`flex min-h-[76px] w-full flex-col justify-between rounded-lg border p-3 text-left transition ${
                  isSelected
                    ? "border-blue-700 bg-blue-50/90 text-slate-950 ring-1 ring-blue-700"
                    : "border-slate-200 bg-white text-slate-900 hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-1.5">
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold">
                    <span>{pack.code}</span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                      T{pack.tier}
                    </span>
                  </span>
                  <span
                    className={`inline-flex h-5 w-5 items-center justify-center rounded border ${
                      isSelected
                        ? "border-blue-700 bg-blue-700 text-white"
                        : "border-slate-300 bg-white text-transparent"
                    }`}
                    aria-hidden="true"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </span>
                </div>
                <div className="mt-2">
                  <div className="truncate text-xs font-semibold text-slate-900">
                    {pack.name}
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-slate-600">
                    {pack.currency} · {pack.region}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
