"use client";

import { ArrowUpRight, ExternalLink } from "lucide-react";
import type { ProblemRegisterCategory } from "@/components/workspace/problem-register/types";

export function OpportunityCategoryExplorer({
  categories,
  totalItems,
  countryName,
  selectedCategory,
  onSelectCategory,
  onOpenRegister,
}: {
  categories: ProblemRegisterCategory[];
  totalItems: number;
  countryName: string;
  selectedCategory: string | null;
  onSelectCategory: (category: string | null) => void;
  onOpenRegister: (categoryId: string) => void;
}) {
  return (
    <>
          {/* Discovered Problem Categories Bar (Interactive on First Tab) */}
          {categories && categories.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                    Discovered Problem Categories ({categories.length} Categories ·{" "}
                    {totalItems} Live Problems)
                  </h2>
                  <p className="mt-0.5 text-[11px] text-slate-600">
                    Click any category to inspect verified real problems and source URLs discovered for {countryName}.
                  </p>
                </div>
                {selectedCategory && (
                  <button
                    type="button"
                    onClick={() => onSelectCategory(null)}
                    className="inline-flex min-h-[32px] items-center rounded-md border border-slate-300 bg-slate-50 px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    Hide Category Preview
                  </button>
                )}
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {categories.map((cat) => {
                  const activeCat = selectedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      aria-pressed={activeCat}
                      onClick={() => onSelectCategory(selectedCategory === cat.id ? null : cat.id)}
                      className={`inline-flex min-h-[36px] items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                        activeCat
                          ? "border-blue-700 bg-blue-700 text-white shadow-2xs"
                          : `${cat.badgeClass} hover:opacity-90`
                      }`}
                    >
                      <span>{cat.label}</span>
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                          activeCat ? "bg-blue-600 text-white" : "bg-white/80 text-slate-900"
                        }`}
                      >
                        {cat.count} ({cat.percentage}%)
                      </span>
                    </button>
                  );
                })}
              </div>

              {selectedCategory &&
                (() => {
                  const catObj = categories.find(
                    (c) => c.id === selectedCategory
                  );
                  if (!catObj) return null;
                  return (
                    <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${catObj.badgeClass}`}
                            >
                              {catObj.label}
                            </span>
                            <span className="font-mono text-[11px] font-semibold text-slate-700">
                              {catObj.count} real problems · {catObj.verifiedUrlCount} verified URLs
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-600">{catObj.description}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenRegister(catObj.id)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-blue-700 hover:bg-slate-50"
                        >
                          <span>View all {catObj.count} in Register</span>
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="mt-3 grid gap-2.5 md:grid-cols-2">
                        {catObj.sampleProblems.map((prob) => (
                          <div
                            key={prob.evidenceCode}
                            className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-3 text-xs"
                          >
                            <div>
                              <div className="flex flex-wrap items-center justify-between gap-1.5 font-mono text-[10px]">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-bold text-slate-900">{prob.evidenceCode}</span>
                                  <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-slate-700">
                                    Class {prob.evidenceClass}
                                  </span>
                                  <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-slate-700">
                                    {prob.platform}
                                  </span>
                                </div>
                                <span className="text-slate-500">{prob.publishedDate}</span>
                              </div>
                              <p className="mt-1.5 leading-relaxed text-slate-800 line-clamp-3">
                                {prob.englishSummary}
                              </p>
                            </div>
                            <div className="mt-2 border-t border-slate-100 pt-2">
                              <a
                                href={prob.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-blue-700 hover:underline"
                              >
                                <span className="truncate max-w-[260px]">{prob.domainHost}</span>
                                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                              </a>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}
            </div>
          )}

    </>
  );
}
