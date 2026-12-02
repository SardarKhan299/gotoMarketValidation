"use client";

import { useEffect, useMemo, useState } from "react";
import { ClassEHypothesisForm } from "./ClassEHypothesisForm";
import { ProblemRegisterPagination } from "./ProblemRegisterPagination";
import { ProblemRegisterResults } from "./ProblemRegisterResults";
import { ProblemRegisterToolbar } from "./ProblemRegisterToolbar";
import type { ProblemRegisterCategory, ProblemRegisterItem } from "./types";

const PAGE_SIZE = 20;

interface ProblemRegisterProps {
  scanId: string;
  items: ProblemRegisterItem[];
  categories: ProblemRegisterCategory[];
  initialCategoryId?: string;
  onRefresh: () => Promise<void>;
}

export function ProblemRegister({
  scanId,
  items,
  categories,
  initialCategoryId,
  onRefresh,
}: ProblemRegisterProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [platformFilter, setPlatformFilter] = useState("ALL");
  const [classFilter, setClassFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState(initialCategoryId ?? "ALL");
  const [showNativeExcerpt, setShowNativeExcerpt] = useState(false);
  const [page, setPage] = useState(1);

  const filteredItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (platformFilter !== "ALL" && item.platform !== platformFilter) return false;
      if (classFilter !== "ALL" && item.evidenceClass !== classFilter) return false;
      if (categoryFilter !== "ALL" && item.categoryId !== categoryFilter) return false;
      if (!query) return true;

      return [
        item.evidenceCode,
        item.categoryLabel,
        item.persona,
        item.englishSummary,
        item.impactWorkaround,
        item.businessIdea,
        item.nativeExcerpt,
        item.sourceTitle,
        item.domainHost,
        item.themeSlug ?? "",
      ].some((value) => value.toLowerCase().includes(query));
    });
  }, [items, platformFilter, classFilter, categoryFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filteredItems.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const hasActiveFilters = Boolean(searchQuery) || platformFilter !== "ALL" || classFilter !== "ALL" || categoryFilter !== "ALL";

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const clearFilters = () => {
    setSearchQuery("");
    setPlatformFilter("ALL");
    setClassFilter("ALL");
    setCategoryFilter("ALL");
    setPage(1);
  };

  return (
    <section role="tabpanel" className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <header className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white px-5 py-5 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
              Research evidence
            </p>
            <h2 className="mt-1 text-lg font-semibold tracking-tight text-slate-950">Problem register</h2>
            <p className="mt-1 text-xs text-slate-600">
              Search verified problems, compare opportunities, and open the original source.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs shadow-sm">
            <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
            <span className="font-semibold tabular-nums text-slate-900">{filteredItems.length}</span>
            <span className="text-slate-500">of {items.length} records</span>
          </div>
        </div>
      </header>

      <ProblemRegisterToolbar
        searchQuery={searchQuery}
        platformFilter={platformFilter}
        classFilter={classFilter}
        categoryFilter={categoryFilter}
        categories={categories}
        showNativeExcerpt={showNativeExcerpt}
        hasActiveFilters={hasActiveFilters}
        onSearchChange={(value) => {
          setSearchQuery(value);
          setPage(1);
        }}
        onPlatformChange={(value) => {
          setPlatformFilter(value);
          setPage(1);
        }}
        onClassChange={(value) => {
          setClassFilter(value);
          setPage(1);
        }}
        onCategoryChange={(value) => {
          setCategoryFilter(value);
          setPage(1);
        }}
        onNativeExcerptToggle={() => setShowNativeExcerpt((previous) => !previous)}
        onClearFilters={clearFilters}
      />

      <ClassEHypothesisForm scanId={scanId} onRefresh={onRefresh} />

      {filteredItems.length === 0 ? (
        <div className="mx-4 my-5 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-5 py-10 text-center sm:mx-5">
          <h3 className="text-sm font-semibold text-slate-900">
            {items.length === 0 ? "No evidence in this register yet" : "No matching evidence"}
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            {items.length === 0
              ? "Verified findings will appear here when available."
              : "Try another search or clear the active filters."}
          </p>
          {items.length > 0 && (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-4 inline-flex min-h-10 items-center rounded-lg bg-black px-4 text-xs font-semibold text-white transition hover:bg-slate-800"
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <>
          <ProblemRegisterResults items={pageItems} showNativeExcerpt={showNativeExcerpt} />
          <ProblemRegisterPagination
            page={safePage}
            pageSize={PAGE_SIZE}
            totalPages={totalPages}
            totalItems={filteredItems.length}
            onPageChange={setPage}
          />
        </>
      )}
    </section>
  );
}
