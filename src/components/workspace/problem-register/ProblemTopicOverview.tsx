"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ProblemRegisterCategory } from "./types";

/** Topic cards above the complaint list. Clicking one filters the list to that topic. */
export function ProblemTopicOverview({
  categories,
  countryName,
  selected,
  onSelect,
}: {
  categories: ProblemRegisterCategory[];
  countryName?: string;
  selected: string;
  onSelect: (categoryId: string) => void;
}) {
  if (categories.length === 0) return null;
  const sorted = [...categories].sort((a, b) => b.count - a.count);

  return (
    <div className="space-y-3 border-b border-slate-100 px-4 py-4 sm:px-5">
      <div>
        <h3 className="text-sm font-semibold text-slate-900">
          What people{countryName ? ` in ${countryName}` : ""} complain about
        </h3>
        <p className="mt-0.5 text-xs text-slate-500">
          {categories.length} topics. Pick one to see only those complaints.
        </p>
      </div>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {sorted.map((cat) => {
          const active = selected === cat.id;
          return (
            <li key={cat.id}>
              <button
                type="button"
                aria-pressed={active}
                onClick={() => onSelect(active ? "ALL" : cat.id)}
                className={cn(
                  "flex min-h-14 w-full flex-col gap-2 rounded-xl border p-3 text-left transition outline-none focus-visible:ring-2 focus-visible:ring-blue-600/40",
                  active ? "border-slate-900 bg-slate-900 text-white shadow-sm" : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                )}
              >
                <span className="flex items-start justify-between gap-2">
                  <span className="text-[13px] font-semibold leading-snug">{cat.label}</span>
                  {active ? (
                    <Check className="size-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <span className={cn("shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium tabular-nums", cat.badgeClass)}>
                      {cat.count}
                    </span>
                  )}
                </span>
                <span className={cn("h-1.5 overflow-hidden rounded-full", active ? "bg-white/20" : "bg-slate-100")} aria-hidden="true">
                  <span
                    className={cn("block h-full rounded-full", active ? "bg-white" : "bg-slate-400")}
                    style={{ width: `${Math.max(4, cat.percentage)}%` }}
                  />
                </span>
                <span className={cn("text-[11px]", active ? "text-white/80" : "text-slate-500")}>
                  {cat.count} complaints · {cat.percentage}% of all
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
