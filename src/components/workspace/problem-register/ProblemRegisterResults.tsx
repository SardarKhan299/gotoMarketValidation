"use client";

import { ExternalLink, Lightbulb, Wrench } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { ProblemRegisterItem } from "./types";

const CLASS_HINT: Record<string, string> = {
  A: "Someone describing their own problem",
  B: "From a regulator or official rule",
  C: "From stats or news",
  D: "From a competitor's reviews",
  E: "Our own guess (not counted in scores)",
};

/** One complaint per card, in a responsive grid. */
export function ProblemRegisterResults({
  items,
}: {
  items: ProblemRegisterItem[];
}) {
  return (
    <ul className="grid gap-3 px-4 py-4 sm:px-5 lg:grid-cols-2">
      {items.map((item) => (
        <li key={item.evidenceCode}>
          <Card className="h-full gap-3 px-4 py-4">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={cn("inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium", item.categoryBadgeClass)}>
                {item.categoryShortLabel}
              </span>
              <Badge variant="outline">{item.platform}</Badge>
              <Badge variant="outline" className="text-slate-500" title={CLASS_HINT[item.evidenceClass]}>
                Class {item.evidenceClass}
              </Badge>
              <span className="ml-auto font-mono text-[10px] text-slate-400">{item.evidenceCode}</span>
            </div>

            <div>
              <h3 className="text-sm font-semibold leading-snug text-slate-900">{item.englishSummary}</h3>
              {item.persona && <p className="mt-1 text-[11px] text-slate-500">{item.persona}</p>}
            </div>

            <dl className="space-y-2 text-xs leading-relaxed">
              <div className="flex gap-2 rounded-lg bg-slate-50 p-2.5">
                <Wrench className="mt-0.5 size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                <div>
                  <dt className="font-semibold text-slate-700">What they do today</dt>
                  <dd className="text-slate-600">{item.impactWorkaround}</dd>
                </div>
              </div>
              <div className="flex gap-2 rounded-lg bg-emerald-50/60 p-2.5">
                <Lightbulb className="mt-0.5 size-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                <div>
                  <dt className="font-semibold text-emerald-900">Business idea</dt>
                  <dd className="text-slate-700">{item.businessIdea}</dd>
                </div>
              </div>
            </dl>


            <a
              href={item.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-auto inline-flex min-h-9 max-w-full items-center gap-1.5 self-start text-xs font-medium text-blue-700 hover:underline"
            >
              <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{item.domainHost}</span>
            </a>
          </Card>
        </li>
      ))}
    </ul>
  );
}
