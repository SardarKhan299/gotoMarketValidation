"use client";

import {
  AlarmClock,
  ArrowUpRight,
  Banknote,
  CheckCircle2,
  CircleDollarSign,
  ExternalLink,
  Megaphone,
  Sparkles,
  UserRound,
  Wrench,
  XCircle,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { Top5CandidateRow } from "@/db/schema";
import type { CandidateCategoryMapping } from "@/lib/engine/auditReportBuilder";
import type { WhyChooseBreakdown } from "@/lib/engine/evaluateBatch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CollapsibleCard } from "@/components/ui/collapsible";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import type { CandidateDetailTab } from "./types";
import { SCORE_FACTORS } from "./reportCopy";

const MAX_EVIDENCE_PREVIEW = 5;

function ScoreFactors({ candidate }: { candidate: Top5CandidateRow }) {
  return (
    <section>
      <h3 className="text-sm font-semibold text-slate-900">How it scored</h3>
      <p className="text-xs text-slate-500">Each factor is rated 1–5. Factors at the top count more.</p>
      <ul className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {SCORE_FACTORS.map((f) => {
          const val = candidate[f.key];
          const barColor = val >= 4 ? "bg-emerald-500" : val >= 3 ? "bg-amber-500" : "bg-rose-500";
          return (
            <li key={f.key} title={`${f.tech} (×${f.weight})`}>
              <div className="flex items-baseline justify-between text-xs">
                <span className="font-medium text-slate-800">{f.label}</span>
                <span className="font-mono tabular-nums text-slate-600">{val}/5</span>
              </div>
              <Progress value={val * 20} aria-label={`${f.label} ${val} of 5`} className="mt-1 h-1.5" indicatorClassName={barColor} />
              <p className="mt-1 text-[11px] text-slate-500">{f.hint}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function StoryCard({ icon: Icon, title, text, highlight }: { icon: LucideIcon; title: string; text: string; highlight?: boolean }) {
  if (!text) return null;
  return (
    <Card className={cn("gap-0 p-4", highlight && "border-blue-200 bg-blue-50/50")}>
      <div className="flex items-center gap-2">
        <span className={cn("flex h-7 w-7 items-center justify-center rounded-lg", highlight ? "bg-blue-100 text-blue-700" : "bg-slate-100 text-slate-600")}>
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        <h4 className="text-sm font-semibold text-slate-900">{title}</h4>
      </div>
      <p className="mt-2 text-[13px] leading-relaxed text-slate-700">{text}</p>
    </Card>
  );
}

function TechnicalChecks({ whyChoose }: { whyChoose: WhyChooseBreakdown }) {
  if (!whyChoose.ideoDesirability && !whyChoose.verificationAudit && !whyChoose.antiFeatureChecklist) return null;
  const dvf = [
    { label: "People want it", tech: "Desirability", text: whyChoose.ideoDesirability },
    { label: "We can build it", tech: "Feasibility", text: whyChoose.ideoFeasibility },
    { label: "It can make money", tech: "Viability", text: whyChoose.ideoViability },
  ].filter((d) => d.text);
  const af = whyChoose.antiFeatureChecklist;
  const filterChecks = af
    ? [
        { ok: af.hardForcingEvent, label: "A real deadline or rule forces action" },
        { ok: af.painkillerNotVitamin, label: "A must-have, not a nice-to-have" },
        { ok: af.singleCoreWorkflow, label: "Can start with one simple feature" },
        { ok: af.verifiedWorkaroundSpend, label: "People already pay for workarounds" },
      ]
    : [];

  return (
    <CollapsibleCard title="Technical checks (for analysts)" className="bg-slate-50/60" contentClassName="border-slate-200">
      <div className="space-y-4 p-4">
        {dvf.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-3">
            {dvf.map((d) => (
              <Card key={d.tech} className="gap-0 rounded-lg p-3">
                <div className="text-xs font-semibold text-slate-900">{d.label}</div>
                <div className="text-[10px] uppercase tracking-wide text-slate-400">{d.tech}</div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-700">{d.text}</p>
              </Card>
            ))}
          </div>
        )}
        {af && (
          <Card className="gap-0 rounded-lg p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-900">
              Is this worth building?
              <Badge variant={af.passedKillOrPivotGate ? "success" : "warning"} className="text-[10px]">
                {af.verdictLabel}
              </Badge>
            </div>
            <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
              {filterChecks.map((c) => (
                <li key={c.label} className="flex items-center gap-1.5 text-xs text-slate-700">
                  {c.ok ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-600" aria-hidden="true" />
                  )}
                  {c.label}
                </li>
              ))}
            </ul>
          </Card>
        )}
        {whyChoose.verificationAudit && (
          <p className="rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-2 font-mono text-[11px] text-emerald-900">
            {whyChoose.verificationAudit}
          </p>
        )}
      </div>
    </CollapsibleCard>
  );
}

export function CandidateStrategyTab({ detailTab, activeCandidate, killSwitches, whyChoose, candCategoryMap, onOpenRegister }: {
  detailTab: CandidateDetailTab;
  activeCandidate: Top5CandidateRow;
  killSwitches: string[];
  whyChoose: WhyChooseBreakdown;
  candCategoryMap: CandidateCategoryMapping | undefined;
  onOpenRegister: (categoryId: string) => void;
}) {
  if (detailTab !== "pillars") return null;

  const story = [
    { icon: UserRound, title: "Who has this problem", text: activeCandidate.persona },
    { icon: Zap, title: "What goes wrong", text: activeCandidate.problemScenario },
    { icon: Wrench, title: "What they use today", text: activeCandidate.currentAlternatives },
    { icon: Sparkles, title: "What you could build", text: activeCandidate.valueProposition, highlight: true },
  ];
  const whyNow = [
    { icon: AlarmClock, title: "Why they must act", tech: "Forcing event", text: whyChoose.forcingEvent },
    { icon: Banknote, title: "Money at stake", tech: "Financial stakes", text: whyChoose.financialStakes },
    { icon: CircleDollarSign, title: "Already paying for", tech: "Proven spend", text: whyChoose.provenSpend },
    { icon: Megaphone, title: "Free way to reach them", tech: "$0-CAC channel", text: whyChoose.zeroCacChannel },
  ].filter((w) => w.text);
  const evidence = candCategoryMap?.matchedProblems ?? [];

  return (
    <div className="space-y-6">
      {killSwitches.length > 0 && (
        <div role="alert" className="space-y-1 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
          <p className="font-semibold">Warning signs</p>
          {killSwitches.map((ks) => (
            <div key={ks} className="flex items-center gap-2">
              <XCircle className="h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
              {ks}
            </div>
          ))}
        </div>
      )}

      <section>
        <h3 className="text-sm font-semibold text-slate-900">The idea in 4 steps</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {story.map((s) => (
            <StoryCard key={s.title} {...s} />
          ))}
        </div>
      </section>

      <ScoreFactors candidate={activeCandidate} />

      {whyNow.length > 0 && (
        <section>
          <h3 className="text-sm font-semibold text-slate-900">Why now</h3>
          <Card className="mt-3 gap-0 divide-y divide-slate-100 py-0">
            <dl>
            {whyNow.map(({ icon: Icon, title, tech, text }) => (
              <div key={title} className="flex gap-3 p-3.5" title={tech}>
                <Icon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                <div>
                  <dt className="text-xs font-semibold text-slate-900">{title}</dt>
                  <dd className="mt-0.5 text-[13px] leading-relaxed text-slate-700">{text}</dd>
                </div>
              </div>
            ))}
            </dl>
          </Card>
        </section>
      )}

      {candCategoryMap && evidence.length > 0 && (
        <section>
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Real Problems Found in This Category{" "}
                <span className="font-normal text-slate-500">({candCategoryMap.matchedProblemsCount})</span>
              </h3>
              <p className="text-xs text-slate-500">Actual posts and reviews this idea is based on. Click to read the source.</p>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenRegister(candCategoryMap.categoryId)}
              className="gap-1 px-3 text-xs font-semibold text-slate-700"
            >
              See all {candCategoryMap.matchedProblemsCount}
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>

          <ul className="mt-3 space-y-2">
            {evidence.slice(0, MAX_EVIDENCE_PREVIEW).map((prob) => (
              <li key={prob.evidenceCode}>
                <a
                  href={prob.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group block rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-blue-600/40"
                >
                  <Card className="gap-0 p-3.5 transition group-hover:border-slate-300 group-hover:shadow-sm">
                  <p className="line-clamp-2 text-[13px] leading-relaxed text-slate-800">“{prob.englishSummary}”</p>
                  <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1 font-medium text-blue-700 group-hover:underline">
                      {prob.domainHost}
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{prob.platform}</span>
                    <span aria-hidden="true">·</span>
                    <span>{prob.publishedDate}</span>
                    <span className="ml-auto font-mono text-slate-400" title="Evidence ID · source quality class">
                      {prob.evidenceCode} · Class {prob.evidenceClass}
                    </span>
                  </div>
                  </Card>
                </a>
              </li>
            ))}
          </ul>
          {evidence.length > MAX_EVIDENCE_PREVIEW && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenRegister(candCategoryMap.categoryId)}
              className="mt-2 w-full text-xs font-semibold text-slate-600"
            >
              Show {evidence.length - MAX_EVIDENCE_PREVIEW} more
            </Button>
          )}
        </section>
      )}

      <TechnicalChecks whyChoose={whyChoose} />
    </div>
  );
}
