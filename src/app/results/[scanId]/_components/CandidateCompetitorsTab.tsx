"use client";

import { ExternalLink, Target } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { CollapsibleCard } from "@/components/ui/collapsible";
import type { CompetitorAuditRow } from "@/db/schema";
import type { CandidateDetailTab } from "./types";

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

export function CandidateCompetitorsTab({ detailTab, candidateAudits, citedUrls }: {
  detailTab: CandidateDetailTab;
  candidateAudits: CompetitorAuditRow[];
  citedUrls: string[];
}) {
  if (detailTab !== "competitors") return null;

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-sm font-semibold text-slate-900">Who else is solving this</h3>
        <p className="mt-0.5 text-xs text-slate-500">
          Existing products and their weak spots — the gaps you can win on.
        </p>
      </div>

      {candidateAudits.length === 0 ? (
        <Card className="border-dashed p-6 text-center text-xs text-slate-500 shadow-none">
          <p>No direct competitors found — that can mean open space, or a market nobody pays for yet.</p>
        </Card>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {candidateAudits.map((comp) => (
            <li key={comp.id}>
              <Card className="h-full gap-0 p-4">
              <div className="flex items-start justify-between gap-2">
                <h4 className="break-words text-sm font-semibold text-slate-900">{comp.incumbentName}</h4>
                <Badge variant="outline" className="bg-slate-50 text-[10px] text-slate-600">
                  {comp.platform}
                </Badge>
              </div>
              <p className="mt-0.5 text-[11px] text-slate-500">Pricing: {comp.pricingModel}</p>

              <div className="mt-3 flex flex-1 gap-2 rounded-lg bg-amber-50/70 p-3 text-xs">
                <Target className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
                <p className="line-clamp-4 leading-relaxed text-slate-700">
                  <span className="font-semibold text-amber-900">Weak spot: </span>
                  {comp.verifiedWeakness}
                </p>
              </div>

              <div className="mt-3 flex gap-4 text-xs font-semibold [&>a]:min-h-10">
                <a href={comp.competitorUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-blue-700 hover:underline">
                  Website <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
                <a href={comp.reviewSourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 hover:underline">
                  Reviews <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {citedUrls.length > 0 && (
        <CollapsibleCard
          title={<span className="text-xs font-semibold text-slate-800">Sources used for this idea ({citedUrls.length})</span>}
        >
          <ul className="divide-y divide-slate-100">
            {citedUrls.map((u) => (
              <li key={u}>
                <a
                  href={u}
                  target="_blank"
                  rel="noreferrer"
                  title={u}
                  className="flex items-center gap-2 px-4 py-2.5 text-xs text-slate-700 hover:bg-slate-50 hover:text-blue-700"
                >
                  <ExternalLink className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
                  <span className="font-medium">{hostOf(u)}</span>
                  <span className="truncate text-[11px] text-slate-400">{u}</span>
                </a>
              </li>
            ))}
          </ul>
        </CollapsibleCard>
      )}
    </div>
  );
}
