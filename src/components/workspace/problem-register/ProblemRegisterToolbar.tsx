"use client";

import { Search } from "lucide-react";
import type { ProblemRegisterCategory } from "./types";

interface ProblemRegisterToolbarProps {
  searchQuery: string;
  platformFilter: string;
  classFilter: string;
  categoryFilter: string;
  categories: ProblemRegisterCategory[];
  showNativeExcerpt: boolean;
  hasActiveFilters: boolean;
  onSearchChange: (value: string) => void;
  onPlatformChange: (value: string) => void;
  onClassChange: (value: string) => void;
  onCategoryChange: (value: string) => void;
  onNativeExcerptToggle: () => void;
  onClearFilters: () => void;
}

export function ProblemRegisterToolbar({
  searchQuery,
  platformFilter,
  classFilter,
  categoryFilter,
  categories,
  showNativeExcerpt,
  hasActiveFilters,
  onSearchChange,
  onPlatformChange,
  onClassChange,
  onCategoryChange,
  onNativeExcerptToggle,
  onClearFilters,
}: ProblemRegisterToolbarProps) {
  return (
    <div className="border-b border-slate-200 bg-white px-4 py-4 sm:px-5">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
        <div className="relative min-w-0 flex-1 xl:max-w-sm">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            aria-label="Search problem register"
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search evidence, problem, or source..."
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm text-slate-900 transition placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none focus:ring-4 focus:ring-slate-900/5"
          />
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:flex xl:flex-1">
          <select
            aria-label="Filter by platform"
            value={platformFilter}
            onChange={(event) => onPlatformChange(event.target.value)}
            className="h-11 min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-slate-400 focus:outline-none focus:ring-4 focus:ring-slate-900/5"
          >
            <option value="ALL">All platforms</option>
            <option value="Web / SaaS">Web / SaaS</option>
            <option value="iOS">iOS</option>
            <option value="Android">Android</option>
          </select>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(event) => onCategoryChange(event.target.value)}
            className="h-11 min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-slate-400 focus:outline-none focus:ring-4 focus:ring-slate-900/5"
          >
            <option value="ALL">All categories</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.label} ({category.count})
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by evidence class"
            value={classFilter}
            onChange={(event) => onClassChange(event.target.value)}
            className="h-11 min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-slate-400 focus:outline-none focus:ring-4 focus:ring-slate-900/5"
          >
            <option value="ALL">All classes</option>
            <option value="A">Class A · Pain</option>
            <option value="B">Class B · Regulator</option>
            <option value="C">Class C · Stats</option>
            <option value="D">Class D · Competitor</option>
            <option value="E">Class E · Hypothesis</option>
          </select>

          <button
            type="button"
            onClick={onNativeExcerptToggle}
            className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-4 focus:ring-slate-900/5"
          >
            {showNativeExcerpt ? "Hide original text" : "Show original text"}
          </button>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onClearFilters}
              className="h-11 rounded-xl px-3 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
