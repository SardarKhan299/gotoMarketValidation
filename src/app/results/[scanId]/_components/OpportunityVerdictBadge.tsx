"use client";

import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { TONE_CLASSES, verdictInfo } from "./reportCopy";

const TONE_ICON = { good: CheckCircle2, maybe: AlertTriangle, bad: XCircle };

/** Plain verdict pill ("Go · 88/100"); the engine verdict stays in the tooltip for analysts. */
export function OpportunityVerdictBadge({ verdict, score }: { verdict: string; score: number }) {
  const info = verdictInfo(verdict);
  const Icon = TONE_ICON[info.tone];
  return (
    <Badge
      variant="outline"
      title={`${verdict} — ${info.summary}`}
      className={cn("font-semibold [&>svg]:size-3.5", TONE_CLASSES[info.tone].pill)}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {info.label}
      <span className="font-mono font-medium opacity-80">{score}/100</span>
    </Badge>
  );
}

/** Circular score meter used in the report hero. */
export function ScoreRing({ score, verdict, size = 88 }: { score: number; verdict: string; size?: number }) {
  const tone = verdictInfo(verdict).tone;
  const r = 40;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, score)) / 100;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="10" className="stroke-slate-100" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          className={TONE_CLASSES[tone].ring}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-bold tabular-nums text-slate-900">{score}</span>
        <span className="text-[10px] font-medium text-slate-500">of 100</span>
      </div>
    </div>
  );
}
