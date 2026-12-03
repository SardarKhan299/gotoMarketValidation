"use client";

import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ClassEHypothesisForm } from "./ClassEHypothesisForm";
import { ProblemRegisterPagination } from "./ProblemRegisterPagination";
import { ProblemRegisterResults } from "./ProblemRegisterResults";
import { ProblemRegisterToolbar } from "./ProblemRegisterToolbar";
import { ProblemTopicOverview } from "./ProblemTopicOverview";
import type { ProblemRegisterCategory, ProblemRegisterItem } from "./types";

const PAGE_SIZE = 20;

interface ProblemRegisterProps {
  scanId: string;
  items: ProblemRegisterItem[];
  categories: ProblemRegisterCategory[];
  initialCategoryId?: string;
  countryName?: string;
  onRefresh: () => Promise<void>;
}

export function ProblemRegister({
  scanId,
  items,
  categories,
  initialCategoryId,
  countryName,
  onRefresh,
}: ProblemRegisterProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [platformFilter, setPlatformFilter] = useState("ALL");
  const [classFilter, setClassFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState(initialCategoryId ?? "ALL");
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
    <Card role="tabpanel" className="gap-0 overflow-hidden py-0">
      <CardHeader className="border-b border-slate-100 py-5">
        <CardTitle className="text-base">Everything people complained about</CardTitle>
        <CardDescription>Search and filter every complaint we found, see the business idea behind it, and open the original post.</CardDescription>
        <CardAction>
          <Badge variant="secondary" className="px-2.5 py-1 text-xs tabular-nums">
            <span className="font-semibold text-slate-900">{filteredItems.length}</span> of {items.length}
          </Badge>
        </CardAction>
      </CardHeader>

      <ProblemTopicOverview
        categories={categories}
        countryName={countryName}
        selected={categoryFilter}
        onSelect={(id) => {
          setCategoryFilter(id);
          setPage(1);
        }}
      />

      <ProblemRegisterToolbar
        searchQuery={searchQuery}
        platformFilter={platformFilter}
        classFilter={classFilter}
        categoryFilter={categoryFilter}
        categories={categories}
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
        onClearFilters={clearFilters}
      />

      {filteredItems.length === 0 ? (
        <div className="mx-4 my-5 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-5 py-10 text-center sm:mx-5">
          <h3 className="text-sm font-semibold text-slate-900">
            {items.length === 0 ? "No complaints found yet" : "Nothing matches these filters"}
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            {items.length === 0
              ? "Complaints will appear here once the scan finds them."
              : "Try another search or clear the active filters."}
          </p>
          {items.length > 0 && (
            <Button size="sm" className="mt-4 min-h-10" onClick={clearFilters}>
              Clear filters
            </Button>
          )}
        </div>
      ) : (
        <>
          <ProblemRegisterResults items={pageItems} />
          <ProblemRegisterPagination
            page={safePage}
            pageSize={PAGE_SIZE}
            totalPages={totalPages}
            totalItems={filteredItems.length}
            onPageChange={setPage}
          />
        </>
      )}

      <div className="border-t border-slate-100 p-4 sm:px-5">
        <ClassEHypothesisForm scanId={scanId} onRefresh={onRefresh} />
      </div>
    </Card>
  );
}
