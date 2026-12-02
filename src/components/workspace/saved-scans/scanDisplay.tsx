import type React from "react";
import Link from "next/link";
import { AlertTriangle, ArrowUpRight, Ban, CheckCircle2, Clock, FileSpreadsheet, Loader2, Trash2, XCircle, type LucideIcon } from "lucide-react";
import type { ScanRow } from "@/db/schema";
import { MARKET_CAPABILITY_BY_CODE } from "@/lib/capabilities/markets";
import { cn, flagEmoji } from "@/lib/utils";

const STATUS: Record<string, { label: string; icon: LucideIcon; className: string; spin?: boolean }> = {
  completed: { label: "Completed", icon: CheckCircle2, className: "bg-emerald-50 text-emerald-700 ring-emerald-600/20" },
  completed_with_errors: { label: "Partial", icon: AlertTriangle, className: "bg-amber-50 text-amber-700 ring-amber-600/20" },
  running: { label: "Running", icon: Loader2, className: "bg-blue-50 text-blue-700 ring-blue-600/20", spin: true },
  queued: { label: "Queued", icon: Clock, className: "bg-slate-100 text-slate-600 ring-slate-500/20" },
  failed: { label: "Failed", icon: XCircle, className: "bg-rose-50 text-rose-700 ring-rose-600/20" },
  cancelled: { label: "Cancelled", icon: Ban, className: "bg-slate-100 text-slate-500 ring-slate-500/20" },
};

export const STATUS_FILTERS = Object.entries(STATUS).map(([value, s]) => ({ value, label: s.label }));

export function StatusBadge({ status }: { status: string }) {
  const s = STATUS[status] ?? { label: status, icon: Clock, className: "bg-slate-100 text-slate-600 ring-slate-500/20" };
  const Icon = s.icon;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", s.className)}>
      <Icon className={cn("h-3.5 w-3.5", s.spin && "animate-spin")} aria-hidden="true" />
      {s.label}
    </span>
  );
}

const PLATFORM_ORDER = ["Web / SaaS", "Android", "iOS"];

/** Platforms are always shown as text names, never icons. */
export function PlatformBadges({ platforms }: { platforms: string[] }) {
  const sorted = [...platforms].sort((a, b) => PLATFORM_ORDER.indexOf(a) - PLATFORM_ORDER.indexOf(b));
  return (
    <div className="flex flex-wrap items-center gap-1">
      {sorted.map((p) => (
        <span
          key={p}
          className="inline-flex items-center rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-700"
        >
          {p}
        </span>
      ))}
    </div>
  );
}

const FINISHED = new Set(["completed", "completed_with_errors"]);
export function isFinishedScan(status: string) {
  return FINISHED.has(status);
}

export function MarketCell({ scan }: { scan: ScanRow }) {
  const iso2 = MARKET_CAPABILITY_BY_CODE[scan.countryCode]?.iso2;
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xl leading-none" aria-hidden="true">
        {iso2 ? flagEmoji(iso2) : scan.countryCode}
      </span>
      <div className="min-w-0">
        <p className="truncate font-medium text-slate-900">{scan.countryName}</p>
        <p className="truncate text-xs text-slate-500">
          {scan.customTopic?.trim() || "Broad discovery"}
        </p>
      </div>
    </div>
  );
}

export function formatScanDate(value: string | number | Date) {
  return new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

export function IconText({ icon: Icon, children, className }: { icon: LucideIcon; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5", className)}>
      <Icon className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
      {children}
    </span>
  );
}

type ScanAction = {
  key: string;
  label: string;
  icon: LucideIcon;
  iconClassName?: string;
  href?: string;
  onClick?: () => void;
  iconOnly?: boolean;
  primary?: boolean;
  danger?: boolean;
  external?: boolean;
};

function buildScanActions(scan: ScanRow, canAdmin: boolean, onDelete: (id: string) => void): ScanAction[] {
  const actions: ScanAction[] = [];
  if (isFinishedScan(scan.status)) {
    actions.push({ key: "csv", label: "CSV", icon: FileSpreadsheet, iconClassName: "text-emerald-600", href: `/api/scans/${scan.id}?format=csv`, external: true });
  }
  actions.push({ key: "open", label: "Open", icon: ArrowUpRight, href: `/results/${scan.id}`, primary: true });
  if (canAdmin) {
    actions.push({ key: "delete", label: `Delete ${scan.countryName} scan`, icon: Trash2, onClick: () => onDelete(scan.id), iconOnly: true, danger: true });
  }
  return actions;
}

const ACTION_STYLES = {
  table: {
    base: "h-9 px-3 text-slate-700 hover:bg-slate-100 hover:text-slate-900",
    primary: "",
    iconOnly: "w-9 px-0 text-slate-400",
  },
  card: {
    base: "min-h-[44px] border border-slate-200 px-3 text-slate-700 hover:bg-slate-50",
    primary: "flex-1 border-slate-900 bg-slate-900 text-white hover:bg-slate-800",
    iconOnly: "w-11 px-0 text-slate-500",
  },
} as const;

/** One action list rendered as compact table buttons or full-width card buttons. */
export function ScanActions({
  scan,
  canAdmin,
  onDelete,
  variant,
}: {
  scan: ScanRow;
  canAdmin: boolean;
  onDelete: (id: string) => void;
  variant: keyof typeof ACTION_STYLES;
}) {
  const styles = ACTION_STYLES[variant];
  return (
    <div className={cn("flex items-center gap-1", variant === "table" ? "justify-end" : "mt-4 gap-2")}>
      {buildScanActions(scan, canAdmin, onDelete).map((a) => {
        const Icon = a.icon;
        const className = cn(
          "inline-flex items-center justify-center gap-1.5 rounded-lg text-sm font-medium transition",
          styles.base,
          a.primary && styles.primary,
          a.iconOnly && styles.iconOnly,
          a.danger && "hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
        );
        const content = (
          <>
            {!a.primary && <Icon className={cn("h-4 w-4", a.iconClassName)} aria-hidden="true" />}
            {!a.iconOnly && <span>{a.label}</span>}
            {a.primary && <Icon className="h-4 w-4" aria-hidden="true" />}
          </>
        );
        if (a.onClick) {
          return (
            <button key={a.key} type="button" onClick={a.onClick} aria-label={a.label} title={a.label} className={className}>
              {content}
            </button>
          );
        }
        return a.external ? (
          <a key={a.key} href={a.href} className={className}>
            {content}
          </a>
        ) : (
          <Link key={a.key} href={a.href!} className={className}>
            {content}
          </Link>
        );
      })}
    </div>
  );
}
