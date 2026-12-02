"use client";

import React, { useMemo, useState } from "react";
import { Check, Search } from "lucide-react";
import {
  ALL_CAPABILITY_MARKETS,
  SUPPORTED_REGIONS,
  type MarketCapability,
} from "@/lib/capabilities/markets";
import { flagEmoji } from "@/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface CountrySelectorProps {
  selectedCodes: string[];
  activeInspectorCode: string;
  onChangeSelectedCodes: (codes: string[]) => void;
  onInspectCountry: (code: string) => void;
}

type TierFilter = "all" | 1 | 2 | 3 | 4;

export function CountrySelector({
  selectedCodes,
  onChangeSelectedCodes,
  onInspectCountry,
}: CountrySelectorProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [tierFilter, setTierFilter] = useState<TierFilter>("all");
  const [regionFilter, setRegionFilter] = useState<string>("all");

  const tierCounts = useMemo(() => {
    const count = (t: number) => ALL_CAPABILITY_MARKETS.filter((m) => m.tier === t).length;
    return { all: ALL_CAPABILITY_MARKETS.length, 1: count(1), 2: count(2), 3: count(3), 4: count(4) };
  }, []);

  const visibleMarkets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ALL_CAPABILITY_MARKETS.filter((m) => {
      if (tierFilter !== "all" && m.tier !== tierFilter) return false;
      if (regionFilter !== "all" && m.region !== regionFilter) return false;
      if (!q) return true;
      return [m.code, m.iso2, m.name, m.currency, m.region].some((v) =>
        v.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, tierFilter, regionFilter]);

  const toggleMarket = (market: MarketCapability) => {
    onInspectCountry(market.code);
    onChangeSelectedCodes(
      selectedCodes.includes(market.code)
        ? selectedCodes.filter((c) => c !== market.code)
        : [...selectedCodes, market.code]
    );
  };

  const allVisibleSelected =
    visibleMarkets.length > 0 && visibleMarkets.every((m) => selectedCodes.includes(m.code));

  const toggleVisible = () => {
    const visible = visibleMarkets.map((m) => m.code);
    onChangeSelectedCodes(
      allVisibleSelected
        ? selectedCodes.filter((c) => !visible.includes(c))
        : Array.from(new Set([...selectedCodes, ...visible]))
    );
  };

  const tiers: { id: TierFilter; label: string }[] = [
    { id: "all", label: "All" },
    { id: 1, label: "Tier 1" },
    { id: 2, label: "Tier 2" },
    { id: 3, label: "Tier 3" },
    { id: 4, label: "Tier 4" },
  ];

  return (
    <div className="space-y-4">
      {/* Search + region */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <label htmlFor="country-search-input" className="sr-only">
            Search countries by name, ISO code, currency, or region
          </label>
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            id="country-search-input"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search country, code or currency"
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-600/10"
          />
        </div>
        <Select value={regionFilter} onValueChange={setRegionFilter}>
          <SelectTrigger aria-label="Filter countries by region" className="sm:w-56">
            <SelectValue placeholder="All regions" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All regions</SelectItem>
            {SUPPORTED_REGIONS.map((region) => (
              <SelectItem key={region} value={region}>
                {region}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Tier segmented control */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Filter markets by tier"
          className="inline-flex flex-wrap rounded-xl bg-slate-100 p-1"
        >
          {tiers.map((tab) => {
            const active = tierFilter === tab.id;
            return (
              <button
                key={String(tab.id)}
                type="button"
                aria-pressed={active}
                onClick={() => setTierFilter(tab.id)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${
                  active
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                {tab.label}
                <span className={`text-[11px] ${active ? "text-blue-600" : "text-slate-400"}`}>
                  {tierCounts[tab.id]}
                </span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={toggleVisible}
          disabled={visibleMarkets.length === 0}
          className="text-xs font-semibold text-blue-700 hover:underline disabled:text-slate-400"
        >
          {allVisibleSelected ? "Deselect" : "Select"} all {visibleMarkets.length} shown
        </button>
      </div>

      {/* Country grid */}
      {visibleMarkets.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
          No countries match &ldquo;{searchQuery}&rdquo;.
        </div>
      ) : (
        <div
          role="group"
          aria-label="Supported countries"
          className="grid max-h-[420px] grid-cols-2 gap-2.5 overflow-y-auto p-0.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
        >
          {visibleMarkets.map((pack) => {
            const isSelected = selectedCodes.includes(pack.code);
            return (
              <button
                key={pack.code}
                type="button"
                aria-pressed={isSelected}
                onClick={() => toggleMarket(pack)}
                className={`group relative flex items-center gap-3 rounded-xl border p-3 text-left transition ${
                  isSelected
                    ? "border-blue-600 bg-blue-50 shadow-sm ring-1 ring-blue-600"
                    : "border-slate-200 bg-white hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
                }`}
              >
                <span className="text-2xl leading-none" aria-hidden="true">
                  {flagEmoji(pack.iso2)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-slate-900">
                    {pack.name}
                  </span>
                  <span className="block truncate text-[11px] text-slate-500">
                    {pack.currency} · Tier {pack.tier}
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full transition ${
                    isSelected
                      ? "bg-blue-600 text-white"
                      : "border border-slate-300 text-transparent group-hover:border-slate-400"
                  }`}
                >
                  <Check className="h-3 w-3" strokeWidth={3} />
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
