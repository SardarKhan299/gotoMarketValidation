"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ProblemRegisterPagination({
  page,
  pageSize,
  totalPages,
  totalItems,
  onPageChange,
}: {
  page: number;
  pageSize: number;
  totalPages: number;
  totalItems: number;
  onPageChange: (page: number) => void;
}) {
  const firstItem = (page - 1) * pageSize + 1;
  const lastItem = Math.min(page * pageSize, totalItems);

  return (
    <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <p>
        Showing {firstItem}–{lastItem} of <span className="font-semibold text-slate-900">{totalItems}</span>
      </p>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" className="min-h-10" disabled={page <= 1} onClick={() => onPageChange(Math.max(1, page - 1))}>
          <ChevronLeft aria-hidden="true" /> Prev
        </Button>
        <span className="min-w-14 text-center tabular-nums">
          {page} / {totalPages}
        </span>
        <Button variant="outline" size="sm" className="min-h-10" disabled={page >= totalPages} onClick={() => onPageChange(Math.min(totalPages, page + 1))}>
          Next <ChevronRight aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
