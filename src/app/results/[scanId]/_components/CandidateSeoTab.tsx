"use client";

import { Clock, MousePointerClick, Search, TrendingUp } from "lucide-react";
import type { ProductMarketingEconomics } from "@/lib/engine/marketingEconomics";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { StatCard } from "@/components/ui/stat-card";
import { cn } from "@/lib/utils";
import type { CandidateDetailTab } from "./types";

function difficulty(kd: number) {
  if (kd <= 20) return { label: "Easy", bar: "bg-emerald-500", text: "text-emerald-700" };
  if (kd <= 40) return { label: "Medium", bar: "bg-amber-500", text: "text-amber-700" };
  return { label: "Hard", bar: "bg-rose-500", text: "text-rose-700" };
}

/** "1. Free calculator: ..." → "Free calculator: ..." */
const stripNumber = (step: string) => step.replace(/^\s*\d+[.)]\s*/, "");

export function CandidateSeoTab({ detailTab, econ }: {
  detailTab: CandidateDetailTab;
  econ: ProductMarketingEconomics | undefined;
}) {
  if (detailTab !== "seo" || !econ) return null;

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-sm font-semibold text-slate-900">What people type into Google</h3>
        <p className="mt-0.5 text-xs text-slate-500">
          Ranking for these searches brings you free visitors. Here is how hard and costly each one is.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <StatCard
          label="To rank for all of them"
          value={econ.totalKeywordSeoMonthlyCost}
          hint="Content and links each month"
          tech="Total monthly SEO cost"
        />
        <StatCard
          tone="success"
          label="Quick paid test"
          value={econ.gate2PaidTestSprintCost}
          hint="Buy ~200 clicks to see if people sign up"
          tech="Gate 2 paid test sprint (200 clicks)"
        />
      </div>

      <ul className="space-y-3">
        {econ.keywords.map((kw) => {
          const d = difficulty(kw.seoDifficulty);
          return (
            <li key={kw.keyword}>
              <Card className="gap-0 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <Search className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  <span className="text-sm font-semibold text-slate-900">“{kw.keyword}”</span>
                </div>
                <Badge variant="outline" className="bg-slate-50 text-[10px] text-slate-600">
                  {kw.intentType}
                </Badge>
              </div>

              <dl className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                <div>
                  <dt className="flex items-center gap-1 text-slate-500"><TrendingUp className="h-3 w-3" aria-hidden="true" />Searches / month</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-slate-900">{kw.monthlySearchVolume.toLocaleString()}</dd>
                </div>
                <div title={`Keyword difficulty ${kw.seoDifficulty}/100`}>
                  <dt className="text-slate-500">Difficulty</dt>
                  <dd className="mt-0.5">
                    <span className={cn("font-semibold", d.text)}>{d.label}</span>
                    <span className="ml-1 text-slate-400">{kw.seoDifficulty}/100</span>
                    <Progress value={kw.seoDifficulty} aria-label={`Keyword difficulty ${kw.seoDifficulty} of 100`} className="mt-1 h-1" indicatorClassName={d.bar} />
                  </dd>
                </div>
                <div>
                  <dt className="flex items-center gap-1 text-slate-500"><Clock className="h-3 w-3" aria-hidden="true" />Time to top 3</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900">{kw.estimatedTimeToTop3}</dd>
                </div>
                <div>
                  <dt className="flex items-center gap-1 text-slate-500"><MousePointerClick className="h-3 w-3" aria-hidden="true" />Ad click</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-slate-900">{kw.googleAdsCpc}</dd>
                </div>
              </dl>

              <div className="mt-3 rounded-lg bg-slate-50 p-3 text-xs">
                <p className="leading-relaxed text-slate-700">
                  <span className="font-semibold text-slate-900">How to rank: </span>
                  {kw.howToRankPlaybook}
                </p>
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Links needed: {kw.requiredBacklinksAndAuthority}
                </p>
              </div>

              <p className="mt-2 text-[11px] text-slate-500">
                Cost: <span className="font-medium text-slate-700">{kw.monthlySeoRankingCost}</span> · total to reach top 3:{" "}
                <span className="font-semibold text-slate-900">{kw.totalCostToReachTop3}</span>
              </p>
              </Card>
            </li>
          );
        })}
      </ul>

      {econ.seoExecutionBlueprint.length > 0 && (
        <section>
          <h3 className="text-sm font-semibold text-slate-900">Step-by-step plan</h3>
          <ol className="mt-3 space-y-2">
            {econ.seoExecutionBlueprint.map((step, i) => (
              <li key={step}>
                <Card className="flex-row gap-3 p-3.5 text-[13px] leading-relaxed text-slate-700">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[11px] font-bold text-white">
                  {i + 1}
                </span>
                {stripNumber(step)}
                </Card>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
