import { CalendarDays, Database } from "lucide-react";
import type { ScanRow } from "@/db/schema";
import { parseScanPlatforms } from "../constants";
import { IconText, MarketCell, PlatformBadges, ScanActions, StatusBadge, formatScanDate } from "./scanDisplay";

interface SavedScanCardProps {
  scan: ScanRow;
  canAdmin: boolean;
  onDelete: (scanId: string) => void;
}

/** Mobile card (< md). */
export function SavedScanCard({ scan, canAdmin, onDelete }: SavedScanCardProps) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <MarketCell scan={scan} />
        <StatusBadge status={scan.status} />
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
        <PlatformBadges platforms={parseScanPlatforms(scan.platformsJson)} />
        <div className="flex items-center gap-3">
          <IconText icon={Database}>{scan.totalCollected}</IconText>
          <IconText icon={CalendarDays}>{formatScanDate(scan.createdAt)}</IconText>
        </div>
      </div>
      <ScanActions scan={scan} canAdmin={canAdmin} onDelete={onDelete} variant="card" />
    </article>
  );
}
