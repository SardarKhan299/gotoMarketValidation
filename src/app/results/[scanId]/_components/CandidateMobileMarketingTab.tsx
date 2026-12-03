"use client";

import { Smartphone } from "lucide-react";
import { Card } from "@/components/ui/card";
import { CollapsibleCard } from "@/components/ui/collapsible";
import { StatCard } from "@/components/ui/stat-card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { ProductMarketingEconomics } from "@/lib/engine/marketingEconomics";
import type { CandidateDetailTab } from "./types";

const SPLIT_COLORS = ["bg-blue-500", "bg-emerald-500", "bg-amber-500", "bg-violet-500", "bg-rose-500"];

export function CandidateMobileMarketingTab({ detailTab, econ }: {
  detailTab: CandidateDetailTab;
  econ: ProductMarketingEconomics | undefined;
}) {
  if (detailTab !== "mobile_marketing" || !econ) return null;
  const app = econ.mobileAppInstallEconomics;

  const unitEconomics = [
    { label: "Each customer pays", value: econ.targetMonthlyArpu, hint: "Suggested monthly price", tech: "ARPU" },
    { label: "Cost to win a customer", value: econ.blendedCac, hint: `Ads ${econ.paidSearchCac} · free channels ${econ.organicCommunityCac}`, tech: "Blended CAC" },
    { label: "A customer is worth", value: econ.estimated24MonthLtv, hint: "What they pay over 2 years", tech: "24-month LTV" },
  ];

  return (
    <div className="space-y-7">
      {/* Does the money add up? */}
      <section>
        <h3 className="text-sm font-semibold text-slate-900">Does the money add up?</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {unitEconomics.map((u) => (
            <StatCard key={u.label} label={u.label} value={u.value} hint={u.hint} tech={u.tech} />
          ))}
        </div>
        <Tooltip>
          <TooltipTrigger asChild>
            <div tabIndex={0} className="mt-3 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-blue-600/40">
              <Card className="gap-0 border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-900">
                <p>
                  Every <strong>1</strong> you spend to win a customer comes back as about{" "}
                  <strong className="tabular-nums">{econ.ltvToCacRatio}</strong>.{" "}
                  <span className="text-emerald-800/80">Above 3 is healthy.</span>
                </p>
              </Card>
            </div>
          </TooltipTrigger>
          <TooltipContent>LTV : CAC ratio</TooltipContent>
        </Tooltip>
      </section>

      {/* Monthly budget split */}
      <section>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">Where to spend each month</h3>
          <span className="text-sm font-semibold tabular-nums text-slate-900">{econ.recommendedMonthlyMarketingBudget}</span>
        </div>
        <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
          {econ.channelBudgetSplit.map((ch, i) => (
            <div key={ch.channel} className={SPLIT_COLORS[i % SPLIT_COLORS.length]} style={{ width: `${ch.sharePct}%` }} />
          ))}
        </div>
        <ul className="mt-3 space-y-2">
          {econ.channelBudgetSplit.map((ch, i) => (
            <li key={ch.channel}>
              <Card className="flex-row items-start gap-3 p-3.5">
              <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${SPLIT_COLORS[i % SPLIT_COLORS.length]}`} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-[13px] font-semibold text-slate-900">{ch.channel}</span>
                  <span className="text-xs tabular-nums text-slate-600">
                    <strong className="text-slate-900">{ch.monthlySpend}</strong> · {ch.sharePct}%
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">Expected: {ch.expectedYield}</p>
              </div>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      {/* App installs */}
      <section>
        <h3 className="text-sm font-semibold text-slate-900">If you build an app</h3>
        <p className="mt-0.5 text-xs text-slate-500">What ads cost to get people to install it.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {[
            { label: "iPhone install", value: app.iosCpi, hint: app.iosCostPerTap, tech: "iOS CPI (Apple Search Ads)" },
            { label: "Android install", value: app.androidCpi, hint: app.androidCostPerClick, tech: "Android CPI" },
            { label: "One paying user", value: app.costPerPaidMobileSubscriber, hint: `Free trial start: ${app.costPerTrialStart}`, tech: "Cost per paid subscriber", strong: true },
          ].map((c) => (
            <StatCard
              key={c.label}
              icon={Smartphone}
              label={c.label}
              value={<span className={`text-base ${c.strong ? "text-emerald-700" : "text-slate-900"}`}>{c.value}</span>}
              hint={c.hint}
              tech={c.tech}
            />
          ))}
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Card className="gap-0 border-transparent bg-slate-50 p-4 shadow-none">
            <div className="text-xs text-slate-500">1,000 installs with ads only</div>
            <div className="mt-1 text-sm font-semibold tabular-nums text-slate-900">{app.budgetFor1000PaidInstalls}</div>
          </Card>
          <Card className="gap-0 border-transparent bg-emerald-50/70 p-4 shadow-none">
            <div className="text-xs text-emerald-800">1,000 installs with app-store SEO</div>
            <div className="mt-1 text-sm font-semibold tabular-nums text-emerald-900">{app.budgetFor1000BlendedInstalls}</div>
          </Card>
        </div>

        <CollapsibleCard title={<span className="text-xs font-semibold text-slate-800">App store listing tips</span>} className="mt-3">
          <div className="space-y-2 p-4 text-xs leading-relaxed text-slate-700">
            <p className="font-mono text-[11px] text-slate-900">{app.asoTitleAndSubtitleKeywords}</p>
            <p>{app.asoRankingPlaybook}</p>
            <p className="text-[11px] text-slate-500">Blended cost per install (ads + store SEO): {app.blendedAsoPlusPaidCpi}</p>
          </div>
        </CollapsibleCard>
      </section>
    </div>
  );
}
