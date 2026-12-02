import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Database, Globe2, Plus, Search } from "lucide-react";
import type { ScanRow } from "@/db/schema";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateViews";
import { DeleteConfirmModal } from "@/components/ui/DeleteConfirmModal";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Pagination } from "@/components/ui/pagination";
import { SavedScanCard } from "./SavedScanCard";
import { SavedScansTable } from "./SavedScansTable";
import { STATUS_FILTERS } from "./scanDisplay";

const PAGE_SIZE = 10;

interface SavedScansSectionProps {
  scans: ScanRow[];
  loading: boolean;
  error: string | null;
  canWrite: boolean;
  canAdmin: boolean;
  onRetry: () => void;
  onStartNew: () => void;
  onDelete: (scanId: string) => void;
}

function Stat({ icon: Icon, label, value }: { icon: typeof Globe2; label: string; value: string | number }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <div>
        <p className="text-xs text-slate-500">{label}</p>
        <p className="text-lg font-semibold tabular-nums text-slate-900">{value}</p>
      </div>
    </div>
  );
}

export function SavedScansSection({
  scans,
  loading,
  error,
  canWrite,
  canAdmin,
  onRetry,
  onStartNew,
  onDelete,
}: SavedScansSectionProps) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const filteredScans = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scans.filter((s) => {
      if (status !== "all" && s.status !== status) return false;
      if (!q) return true;
      return [s.countryCode, s.countryName, s.id, s.customTopic ?? ""].some((v) => v.toLowerCase().includes(q));
    });
  }, [scans, query, status]);

  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(filteredScans.length / PAGE_SIZE));
  useEffect(() => setPage(1), [query, status]);
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);
  const pageScans = filteredScans.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const from = (page - 1) * PAGE_SIZE + 1;
  const to = from + pageScans.length - 1;

  const stats = useMemo(
    () => ({
      markets: new Set(scans.map((s) => s.countryCode)).size,
      evidence: scans.reduce((sum, s) => sum + (s.totalCollected ?? 0), 0),
      completed: scans.filter((s) => s.status === "completed").length,
    }),
    [scans]
  );

  const confirmDelete = (id: string) => setPendingDeleteId(id);
  const deletePendingScan = () => {
    if (pendingDeleteId) onDelete(pendingDeleteId);
    setPendingDeleteId(null);
  };

  const filtering = query.trim() !== "" || status !== "all";

  return (
    <div className="space-y-5">
      <DeleteConfirmModal
        open={pendingDeleteId !== null}
        title="Delete this scan?"
        description="This cannot be undone."
        confirmLabel="Delete scan"
        onConfirm={deletePendingScan}
        onCancel={() => setPendingDeleteId(null)}
      />
      {scans.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { icon: Globe2, label: "Markets scanned", value: stats.markets },
            { icon: CheckCircle2, label: "Completed scans", value: `${stats.completed} / ${scans.length}` },
            { icon: Database, label: "Evidence collected", value: stats.evidence.toLocaleString() },
          ].map((stat) => (
            <Stat key={stat.label} {...stat} />
          ))}
        </div>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <label htmlFor="saved-scans-search" className="sr-only">
            Search saved scans
          </label>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            id="saved-scans-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by country or topic"
            className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-600/10"
          />
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger aria-label="Filter by status" className="sm:w-44">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {STATUS_FILTERS.map((s) => (
              <SelectItem key={s.value} value={s.value}>
                {s.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {canWrite && (
          <button
            type="button"
            onClick={onStartNew}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 text-xs font-semibold text-white transition hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New scan
          </button>
        )}
      </div>

      {loading ? (
        <LoadingState label="Loading saved scans..." rows={4} />
      ) : error ? (
        <ErrorState title="Failed to load saved scans" message={error} onRetry={onRetry} />
      ) : filteredScans.length === 0 ? (
        <EmptyState
          title={scans.length === 0 ? "No saved scans yet" : "No scans match your filters"}
          description={
            scans.length === 0
              ? "Finished country scans show up here automatically."
              : "Try a different search or status."
          }
          actionLabel={scans.length === 0 ? "Start new research" : "Clear filters"}
          onAction={() => {
            if (scans.length === 0) onStartNew();
            else {
              setQuery("");
              setStatus("all");
            }
          }}
        />
      ) : (
        <>
          <div className="grid gap-3 md:hidden">
            {pageScans.map((scan) => (
              <SavedScanCard key={scan.id} scan={scan} canAdmin={canAdmin} onDelete={confirmDelete} />
            ))}
          </div>
          <SavedScansTable scans={pageScans} canAdmin={canAdmin} onDelete={confirmDelete} />
          <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
            <p className="text-sm text-slate-500">
              Showing <span className="font-medium text-slate-900">{from}–{to}</span> of{" "}
              <span className="font-medium text-slate-900">{filteredScans.length}</span>
              {filtering ? ` (filtered from ${scans.length})` : ""} scans
            </p>
            <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
          </div>
        </>
      )}
    </div>
  );
}
