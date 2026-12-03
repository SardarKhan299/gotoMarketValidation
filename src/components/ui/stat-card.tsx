import * as React from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "./card";
import { Tooltip, TooltipContent, TooltipTrigger } from "./tooltip";

/** Small metric tile built on Card; `tech` shows the technical name in a Tooltip. */
export function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  tech,
  tone = "default",
  className,
}: {
  icon?: LucideIcon;
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  tech?: string;
  tone?: "default" | "success";
  className?: string;
}) {
  const body = (
    <Card
      className={cn(
        "h-full gap-0 px-4 py-4",
        tone === "success" && "border-emerald-200 bg-emerald-50/60",
        className
      )}
    >
      <div className={cn("flex items-center gap-1.5 text-xs font-medium", tone === "success" ? "text-emerald-800" : "text-slate-500")}>
        {Icon && <Icon className="size-3.5" aria-hidden="true" />}
        {label}
      </div>
      <div className={cn("mt-1.5 text-lg font-semibold tabular-nums", tone === "success" ? "text-emerald-900" : "text-slate-900")}>{value}</div>
      {hint && <p className={cn("mt-0.5 text-[11px] leading-snug", tone === "success" ? "text-emerald-800/80" : "text-slate-500")}>{hint}</p>}
    </Card>
  );
  if (!tech) return body;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div tabIndex={0} className="h-full rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-blue-600/40">{body}</div>
      </TooltipTrigger>
      <TooltipContent>{tech}</TooltipContent>
    </Tooltip>
  );
}
