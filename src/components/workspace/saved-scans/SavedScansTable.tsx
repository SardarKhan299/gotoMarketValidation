import { CalendarDays, Database } from "lucide-react";
import type { ScanRow } from "@/db/schema";
import { DataTable, type ColumnDef } from "@/components/ui/data-table";
import { parseScanPlatforms } from "../constants";
import { IconText, MarketCell, PlatformBadges, ScanActions, StatusBadge, formatScanDate } from "./scanDisplay";

interface SavedScansTableProps {
  scans: ScanRow[];
  canAdmin: boolean;
  onDelete: (scanId: string) => void;
}

function scanColumns(canAdmin: boolean, onDelete: (id: string) => void): ColumnDef<ScanRow>[] {
  return [
    { id: "market", header: "Market", className: "max-w-[320px] pl-5", cell: (s) => <MarketCell scan={s} /> },
    { id: "platforms", header: "Platforms", cell: (s) => <PlatformBadges platforms={parseScanPlatforms(s.platformsJson)} /> },
    { id: "status", header: "Status", cell: (s) => <StatusBadge status={s.status} /> },
    {
      id: "evidence",
      header: "Evidence",
      className: "text-right",
      cell: (s) => <IconText icon={Database} className="font-medium tabular-nums text-slate-900">{s.totalCollected}</IconText>,
    },
    {
      id: "date",
      header: "Date",
      className: "text-slate-600",
      cell: (s) => <IconText icon={CalendarDays}>{formatScanDate(s.createdAt)}</IconText>,
    },
    {
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      className: "pr-5",
      cell: (s) => <ScanActions scan={s} canAdmin={canAdmin} onDelete={onDelete} variant="table" />,
    },
  ];
}

/** Desktop table (md+). */
export function SavedScansTable({ scans, canAdmin, onDelete }: SavedScansTableProps) {
  return (
    <DataTable
      className="hidden md:block"
      columns={scanColumns(canAdmin, onDelete)}
      rows={scans}
      getRowId={(s) => s.id}
    />
  );
}
