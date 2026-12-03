"use client";

import { Smartphone } from "lucide-react";
import type { ProductMarketingEconomics } from "@/lib/engine/marketingEconomics";
import type { CandidateDetailTab } from "./types";

export function CandidateMobileMarketingTab({ detailTab, econ }: {
  detailTab: CandidateDetailTab;
  econ: ProductMarketingEconomics | undefined;
}) {
  return (
    <>
      {/* SUB-TAB 3: MOBILE CPI & MARKETING BUDGET */}
      {detailTab === "mobile_marketing" && econ && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-6">
            <div className="rounded-lg border border-slate-200 p-3">
              <div className="text-[11px] text-slate-600">ARPU</div>
              <div className="mt-1 font-mono text-xs font-bold text-slate-900">
                {econ.targetMonthlyArpu}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 p-3">
              <div className="text-[11px] text-slate-600">24-Mo LTV</div>
              <div className="mt-1 font-mono text-xs font-bold text-slate-900">
                {econ.estimated24MonthLtv}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 p-3">
              <div className="text-[11px] text-slate-600">Paid CAC</div>
              <div className="mt-1 font-mono text-xs font-bold text-slate-900">
                {econ.paidSearchCac}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 p-3">
              <div className="text-[11px] text-slate-600">Organic CAC</div>
              <div className="mt-1 font-mono text-xs font-bold text-emerald-700">
                {econ.organicCommunityCac}
              </div>
            </div>
            <div className="rounded-lg border border-slate-900 bg-slate-50 p-3">
              <div className="text-[11px] font-medium text-slate-700">
                Blended CAC
              </div>
              <div className="mt-1 font-mono text-xs font-bold text-slate-900">
                {econ.blendedCac}
              </div>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
              <div className="text-[11px] text-emerald-800">LTV : CAC</div>
              <div className="mt-1 font-mono text-xs font-bold text-emerald-900">
                {econ.ltvToCacRatio}:1
              </div>
            </div>
          </div>

          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <span className="font-semibold text-slate-900">
                Mobile App Install Costs (iOS &amp; Android)
              </span>
              <span className="font-mono text-xs font-semibold text-slate-700">
                Blended CPI: {econ.mobileAppInstallEconomics.blendedAsoPlusPaidCpi}
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-slate-200 p-3.5">
                <div className="flex items-center gap-1.5 text-slate-600">
                  <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>iOS CPI (ASA)</span>
                </div>
                <div className="mt-1 font-mono text-base font-bold text-slate-900 tabular-nums">
                  {econ.mobileAppInstallEconomics.iosCpi}
                </div>
                <div className="mt-1 text-[11px] text-slate-600">
                  {econ.mobileAppInstallEconomics.iosCostPerTap}
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 p-3.5">
                <div className="flex items-center gap-1.5 text-slate-600">
                  <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Android CPI</span>
                </div>
                <div className="mt-1 font-mono text-base font-bold text-slate-900 tabular-nums">
                  {econ.mobileAppInstallEconomics.androidCpi}
                </div>
                <div className="mt-1 text-[11px] text-slate-600">
                  {econ.mobileAppInstallEconomics.androidCostPerClick}
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 p-3.5">
                <div className="text-slate-600">Cost / Paid Subscriber</div>
                <div className="mt-1 font-mono text-base font-bold text-emerald-700 tabular-nums">
                  {econ.mobileAppInstallEconomics.costPerPaidMobileSubscriber}
                </div>
                <div className="mt-1 text-[11px] text-slate-600">
                  Trial: {econ.mobileAppInstallEconomics.costPerTrialStart}
                </div>
              </div>
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
                <div className="text-[11px] text-slate-600">
                  1,000 Paid Installs
                </div>
                <div className="mt-0.5 font-mono text-sm font-bold text-slate-900">
                  {econ.mobileAppInstallEconomics.budgetFor1000PaidInstalls}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
                <div className="text-[11px] text-slate-600">
                  1,000 Blended Installs (w/ ASO)
                </div>
                <div className="mt-0.5 font-mono text-sm font-bold text-emerald-800">
                  {econ.mobileAppInstallEconomics.budgetFor1000BlendedInstalls}
                </div>
              </div>
            </div>

            <div className="mt-3 rounded-lg border border-slate-200 p-3.5">
              <div className="font-mono text-xs font-semibold text-slate-900">
                {econ.mobileAppInstallEconomics.asoTitleAndSubtitleKeywords}
              </div>
              <p className="mt-1.5 text-slate-700">
                <strong>ASO Strategy:</strong>{" "}
                {econ.mobileAppInstallEconomics.asoRankingPlaybook}
              </p>
            </div>
          </div>

          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <span className="font-semibold text-slate-900">
                Monthly Marketing Budget Split
              </span>
              <span className="font-mono text-xs font-bold text-slate-900">
                {econ.recommendedMonthlyMarketingBudget}
              </span>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-3">
              {econ.channelBudgetSplit.map((ch) => (
                <div
                  key={ch.channel}
                  className="rounded-lg border border-slate-200 p-3.5"
                >
                  <div className="flex items-center justify-between font-mono text-xs font-bold text-slate-900">
                    <span>{ch.monthlySpend}</span>
                    <span className="text-slate-600">{ch.sharePct}%</span>
                  </div>
                  <div className="mt-1 font-semibold text-slate-800">
                    {ch.channel}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-600">
                    {ch.expectedYield}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
