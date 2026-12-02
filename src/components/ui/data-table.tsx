import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./table";

export type ColumnDef<T> = {
  id: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  /** Applied to both the header and the body cell (alignment, padding, width). */
  className?: string;
};

/** Generic table driven by a column-definition array, built on shadcn Table primitives. */
export function DataTable<T>({
  columns,
  rows,
  getRowId,
  className,
  dense = false,
}: {
  columns: ColumnDef<T>[];
  rows: T[];
  getRowId: (row: T) => string;
  className?: string;
  /** Smaller text and padding for wide numeric tables. */
  dense?: boolean;
}) {
  return (
    <div className={cn("overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm", className)}>
      <Table>
        <TableHeader className="bg-slate-50/80">
          <TableRow className="hover:bg-transparent">
            {columns.map((col) => (
              <TableHead
                key={col.id}
                className={cn(dense && "h-9 px-3 text-[11px] font-semibold uppercase tracking-wide", col.className)}
              >
                {col.header}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={getRowId(row)}>
              {columns.map((col) => (
                <TableCell key={col.id} className={cn(dense && "px-3 py-2.5 text-[13px]", col.className)}>
                  {col.cell(row)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
