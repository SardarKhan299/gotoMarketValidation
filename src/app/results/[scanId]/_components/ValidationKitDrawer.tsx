"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Copy, Globe, X } from "lucide-react";
import type { MarketCostBenchmark } from "@/lib/engine/marketingEconomics";
import type { InterviewQuestionItem } from "@/lib/engine/pitchKitGenerator";
import type { Top5CandidateRow, ValidationPageRow } from "@/db/schema";

export function ValidationKitDrawer({
  drawerCandidate,
  activeValidationPage,
  mkt,
  onClose,
  onInterviewUpdate,
}: {
  drawerCandidate: Top5CandidateRow | null;
  activeValidationPage: ValidationPageRow | null;
  mkt: MarketCostBenchmark;
  onClose: () => void;
  onInterviewUpdate: (action: "record_interview_confirmed" | "record_interview_rejected") => void;
}) {
  const [copiedDm, setCopiedDm] = useState(false);
  const copyOutreach = () => {
    if (!activeValidationPage) return;
    void navigator.clipboard.writeText(activeValidationPage.outreachDm);
    setCopiedDm(true);
    setTimeout(() => setCopiedDm(false), 2000);
  };

  return (
    <>
      {/* PITCH KIT & VALIDATION SLIDE-OVER DRAWER */}
      {drawerCandidate && activeValidationPage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Validation & Pitch Kit"
          onClick={() => {
            onClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-end bg-slate-950/40 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-xl flex-col overflow-y-auto border-l border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  Validation Kit · Rank #{drawerCandidate.rank}
                </span>
                <h3 className="mt-0.5 text-base font-semibold text-slate-900">
                  {drawerCandidate.problemTitle}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close validation drawer"
                onClick={() => {
                  setDrawerCandidate(null);
                  setActiveValidationPage(null);
                }}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 space-y-5 text-xs">
              <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center">
                <div>
                  <div className="font-semibold text-slate-900">
                    Hosted Gate 2 Pilot Page
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-600">
                    5-question calculator &amp; refundable {mkt.currencySymbol}
                    {(activeValidationPage.depositCents / 100).toFixed(2)} deposit.
                  </p>
                </div>
                <Link
                  href={`/v/${activeValidationPage.slug}`}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <span>Open Pilot Page</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-lg border border-slate-200 p-3">
                  <div className="text-[11px] text-slate-600">Gate 1 Pain</div>
                  <div className="mt-1 font-mono text-sm font-bold text-slate-900">
                    {activeValidationPage.interviewsTotal > 0
                      ? Math.round(
                          (activeValidationPage.interviewsConfirmed /
                            activeValidationPage.interviewsTotal) *
                            100
                        )
                      : 0}
                    % ({activeValidationPage.interviewsConfirmed}/{activeValidationPage.interviewsTotal})
                  </div>
                  <div className="mt-1.5 flex gap-1.5 text-[10px]">
                    <button
                      type="button"
                      onClick={() => onInterviewUpdate("record_interview_confirmed")}
                      className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-semibold text-emerald-800 hover:bg-emerald-100"
                    >
                      + Pain
                    </button>
                    <button
                      type="button"
                      onClick={() => onInterviewUpdate("record_interview_rejected")}
                      className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      + No
                    </button>
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 p-3">
                  <div className="text-[11px] text-slate-600">Gate 2 Conv</div>
                  <div className="mt-1 font-mono text-sm font-bold text-slate-900">
                    {activeValidationPage.visitorsCount > 0
                      ? (
                          (activeValidationPage.signupsCount /
                            activeValidationPage.visitorsCount) *
                          100
                        ).toFixed(1)
                      : "0.0"}
                    %
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 p-3">
                  <div className="text-[11px] text-slate-600">Deposits</div>
                  <div className="mt-1 font-mono text-sm font-bold text-emerald-700">
                    {activeValidationPage.depositsCount} ({mkt.currencySymbol}
                    {(
                      (activeValidationPage.depositsCount *
                        activeValidationPage.depositCents) /
                      100
                    ).toFixed(0)}
                    )
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 p-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-semibold text-slate-900">
                    Outreach DM ({activeValidationPage.locale})
                  </span>
                  <button
                    type="button"
                    onClick={copyOutreach}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded border border-slate-300 px-2.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    {copiedDm ? "Copied" : "Copy"}
                  </button>
                </div>
                <p className="rounded bg-slate-50 p-3 leading-relaxed text-slate-800">
                  {activeValidationPage.outreachDm}
                </p>
              </div>

              <div className="space-y-2.5">
                <div className="font-semibold text-slate-900">
                  15-Minute Discovery Interview Script
                </div>
                {(() => {
                  let script: InterviewQuestionItem[] = [];
                  try {
                    script = JSON.parse(activeValidationPage.interviewScriptJson);
                  } catch {
                    script = [];
                  }
                  return script.map((step) => (
                    <div
                      key={step.minuteMark}
                      className="rounded-lg border border-slate-200 p-3.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-900">{step.phase}</span>
                        <span className="font-mono text-[10px] text-slate-600">
                          {step.minuteMark}
                        </span>
                      </div>
                      <p className="mt-1.5 text-slate-800">&ldquo;{step.question}&rdquo;</p>
                      <p className="mt-1 text-[11px] text-slate-600">
                        <strong className="text-slate-800">Pass:</strong> {step.passSignal}
                      </p>
                    </div>
                  ));
                })()}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
