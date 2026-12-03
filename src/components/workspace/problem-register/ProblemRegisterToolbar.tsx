"use client";

import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { ProblemRegisterCategory } from "./types";

interface ProblemRegisterToolbarProps {
  searchQuery: string;
  platformFilter: string;
  classFilter: string;
  categoryFilter: string;
  categories: ProblemRegisterCategory[];
  hasActiveFilters: boolean;
  onSearchChange: (value: string) => void;
  onPlatformChange: (value: string) => void;
  onClassChange: (value: string) => void;
  onCategoryChange: (value: string) => void;
  onClearFilters: () => void;
}

const CLASS_OPTIONS = [
  { value: "A", label: "A · People's own pain" },
  { value: "B", label: "B · Rules & regulators" },
  { value: "C", label: "C · Stats & news" },
  { value: "D", label: "D · Competitor reviews" },
  { value: "E", label: "E · Our guesses" },
];

/** Filters for "what people complain about" in this market. */
export function ProblemRegisterToolbar({
  searchQuery,
  platformFilter,
  classFilter,
  categoryFilter,
  categories,
  hasActiveFilters,
  onSearchChange,
  onPlatformChange,
  onClassChange,
  onCategoryChange,
  onClearFilters,
}: ProblemRegisterToolbarProps) {
  return (
    <div className="flex flex-col gap-2 border-b border-slate-100 px-4 py-4 sm:px-5 lg:flex-row lg:items-center">
      <div className="relative min-w-0 lg:flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
        <Input
          type="search"
          aria-label="Search problem register"
          value={searchQuery}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search complaints, ideas or websites…"
          className="pl-9"
        />
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:flex lg:shrink-0 lg:items-center">
        <Select value={categoryFilter} onValueChange={onCategoryChange}>
          <SelectTrigger aria-label="Filter by category" className="min-h-10 lg:w-52">
            <SelectValue placeholder="All topics" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All topics</SelectItem>
            {categories.map((category) => (
              <SelectItem key={category.id} value={category.id}>
                {category.label} ({category.count})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={platformFilter} onValueChange={onPlatformChange}>
          <SelectTrigger aria-label="Filter by platform" className="min-h-10 lg:w-40">
            <SelectValue placeholder="All platforms" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All platforms</SelectItem>
            <SelectItem value="Web / SaaS">Web / SaaS</SelectItem>
            <SelectItem value="iOS">iOS</SelectItem>
            <SelectItem value="Android">Android</SelectItem>
          </SelectContent>
        </Select>

        <Select value={classFilter} onValueChange={onClassChange}>
          <SelectTrigger aria-label="Filter by evidence class" className="min-h-10 lg:w-48">
            <SelectValue placeholder="All source types" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All source types</SelectItem>
            {CLASS_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {hasActiveFilters && (
        <Button variant="ghost" size="sm" className="min-h-10 shrink-0 self-start lg:self-auto" onClick={onClearFilters}>
          <X aria-hidden="true" /> Clear
        </Button>
      )}
    </div>
  );
}
