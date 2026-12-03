"use client";

import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import type { Top5CandidateRow } from "@/db/schema";
import type { TransparencyAuditReport } from "@/lib/engine/auditReportBuilder";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { OpportunityVerdictBadge } from "./OpportunityVerdictBadge";
import { TONE_CLASSES, cleanTitle, verdictInfo } from "./reportCopy";

/** Full-width list of ideas. Clicking a card opens its detail view. */
export function RankedOpportunityList({
  candidates,
  transparencyReport,
  onOpenIdea,
}: {
  candidates: Top5CandidateRow[];
  transparencyReport: TransparencyAuditReport;
  onOpenIdea: (rank: number) => void;
}) {
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-base font-semibold text-slate-900">Top {candidates.length} business ideas</h2>
        <p className="text-xs text-slate-500">Ranked by score. Open any idea to see the full breakdown.</p>
      </div>

      <ul className="grid gap-3 md:grid-cols-2">
        {candidates.map((cand) => {
          const econ = transparencyReport.top5MarketingEconomics?.[cand.id];
          const catMap = transparencyReport.top5CandidateCategories?.[cand.id];
          const info = verdictInfo(cand.verdict);
          return (
            <li key={cand.id} className={cn(cand.rank === 1 && "md:col-span-2")}>
              <button
                type="button"
                onClick={() => onOpenIdea(cand.rank)}
                className="group h-full w-full rounded-2xl text-left outline-none focus-visible:ring-2 focus-visible:ring-blue-600/40"
              >
                <Card className="h-full gap-0 rounded-2xl p-5 transition group-hover:-translate-y-0.5 group-hover:border-slate-300 group-hover:shadow-md">
                <div className="flex items-start gap-3">
                  <span
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold",
                      cand.rank === 1 ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"
                    )}
                  >
                    {cand.rank}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3 className="text-base font-semibold leading-snug text-slate-900">{cleanTitle(cand.problemTitle)}</h3>
                      <OpportunityVerdictBadge verdict={cand.verdict} score={cand.finalScore} />
                    </div>
                    <p className={cn("mt-0.5 text-xs font-medium", TONE_CLASSES[info.tone].text)}>{info.summary}</p>
                  </div>
                </div>

                <Progress
                  value={cand.finalScore}
                  aria-label={`Score ${cand.finalScore} of 100`}
                  className="mt-3 h-1.5"
                  indicatorClassName={TONE_CLASSES[info.tone].bar}
                />

                {cand.valueProposition && (
                  <p className={cn("mt-3 text-[13px] leading-relaxed text-slate-600", cand.rank === 1 ? "line-clamp-2" : "line-clamp-3")}>
                    {cand.valueProposition}
                  </p>
                )}

                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5 text-slate-500">
                    {catMap && (
                      <Badge variant="outline" className={catMap.categoryBadgeClass}>
                        {catMap.categoryLabel}
                      </Badge>
                    )}
                    {catMap && <span>{catMap.matchedProblemsCount} complaints</span>}
                    {econ && <span>· could charge {econ.targetMonthlyArpu}</span>}
                  </div>
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-900">
                    See details
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                </div>
                </Card>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Bar above an open idea: back to list + previous / next idea. */
export function IdeaPager({
  candidates,
  activeRank,
  onBack,
  onOpenIdea,
}: {
  candidates: Top5CandidateRow[];
  activeRank: number;
  onBack: () => void;
  onOpenIdea: (rank: number) => void;
}) {
  const idx = candidates.findIndex((c) => c.rank === activeRank);
  const prev = candidates[idx - 1];
  const next = candidates[idx + 1];

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <Button type="button" variant="ghost" onClick={onBack} className="-ml-2 gap-1.5 px-2 text-slate-600">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        All ideas
      </Button>
      <div className="flex items-center gap-2">
        <span className="text-xs text-slate-500">
          Idea {idx + 1} of {candidates.length}
        </span>
        <Button type="button" variant="outline" size="sm" disabled={!prev} onClick={() => prev && onOpenIdea(prev.rank)} className="min-h-10 gap-1 font-semibold" aria-label="Previous idea">
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          Prev
        </Button>
        <Button type="button" variant="outline" size="sm" disabled={!next} onClick={() => next && onOpenIdea(next.rank)} className="min-h-10 gap-1 font-semibold" aria-label="Next idea">
          Next
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
