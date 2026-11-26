"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  setActiveAnalyticsSection,
  trackAppEvent,
} from "@/components/AnalyticsTracker";
import type { ScanRow, Top5CandidateRow, ValidationPageRow } from "@/db/schema";
import type {
  CalculatorQuestion,
  LandingPageCopy,
} from "@/lib/engine/pitchKitGenerator";
import { useI18n } from "@/lib/i18n/LanguageContext";
import {
  ArrowLeft,
  Calculator,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Layers,
  Loader2,
  Lock,
  Mail,
  Printer,
  ShieldAlert,
  TrendingUp,
} from "lucide-react";

type ValidationSubTab = "calculator" | "scope" | "telemetry";

export default function HostedValidationLandingPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-slate-700">
          <Loader2 className="h-6 w-6 animate-spin text-blue-700" aria-hidden="true" />
          <p className="text-xs font-medium text-slate-600">
            Loading validation page...
          </p>
        </div>
      }
    >
      <HostedValidationLandingPageInner />
    </Suspense>
  );
}

function HostedValidationLandingPageInner() {
  const params = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const slug = params?.slug ?? "";
  const depositQueryStatus = searchParams?.get("deposit");
  const { t } = useI18n();

  const [page, setPage] = useState<ValidationPageRow | null>(null);
  const [candidate, setCandidate] = useState<Top5CandidateRow | null>(null);
  const [scan, setScan] = useState<ScanRow | null>(null);
  const [currencySymbol, setCurrencySymbol] = useState<string>("€");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const recordedVisitRef = useRef<string | null>(null);

  const [activeTab, setActiveTab] = useState<ValidationSubTab>("calculator");

  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [email, setEmail] = useState("");
  const [selectedDepositCents, setSelectedDepositCents] = useState<number>(1500);
  const [signupSuccess, setSignupSuccess] = useState(false);
  const [depositSuccess, setDepositSuccess] = useState(depositQueryStatus === "success");
  const [conciergeSuccess, setConciergeSuccess] = useState(false);
  const [gdprDeleteMsg, setGdprDeleteMsg] = useState<string | null>(null);
  const [submittingAction, setSubmittingAction] = useState<string | null>(null);
  const [copiedShareUrl, setCopiedShareUrl] = useState(false);
  const initialAnalyticsMount = useRef(true);

  useEffect(() => {
    const section = `validation_${activeTab}`;
    setActiveAnalyticsSection(section);
    if (initialAnalyticsMount.current) {
      initialAnalyticsMount.current = false;
      return;
    }
    void trackAppEvent({
      section,
      eventType: "tab_switch",
    });
  }, [activeTab]);

  useEffect(() => {
    async function loadPage() {
      if (!slug) return;
      setLoading(true);
      try {
        const res = await fetch(`/api/validate/${slug}`);
        const json = (await res.json()) as {
          validationPage?: ValidationPageRow;
          candidate?: Top5CandidateRow | null;
          scan?: ScanRow | null;
          marketCostBenchmark?: { currencySymbol?: string } | null;
          error?: string;
        };
        if (!res.ok || !json.validationPage) {
          throw new Error(json.error || "Validation page not found");
        }
        setPage(json.validationPage);
        setCandidate(json.candidate ?? null);
        setScan(json.scan ?? null);
        if (json.marketCostBenchmark?.currencySymbol) {
          setCurrencySymbol(json.marketCostBenchmark.currencySymbol);
        }
        setSelectedDepositCents(json.validationPage.depositCents || 1500);

        if (recordedVisitRef.current !== slug) {
          recordedVisitRef.current = slug;
          void fetch("/api/validate", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ slug, action: "record_visit" }),
          })
            .then((r) => (r.ok ? (r.json() as Promise<{ validationPage?: ValidationPageRow }>) : null))
            .then((vJson) => {
              if (vJson?.validationPage) setPage(vJson.validationPage);
            })
            .catch(() => {});
        }

        const parsedQuestions = JSON.parse(
          json.validationPage.calculatorQuestionsJson
        ) as CalculatorQuestion[];
        const initial: Record<string, number> = {};
        for (const q of parsedQuestions) {
          initial[q.id] = q.options[0]?.riskPoints ?? 15;
        }
        setAnswers(initial);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setLoading(false);
      }
    }
    loadPage();
  }, [slug]);

  const landingCopy: LandingPageCopy | null = useMemo(() => {
    if (!page) return null;
    try {
      return JSON.parse(page.landingCopyJson) as LandingPageCopy;
    } catch {
      return null;
    }
  }, [page]);

  const questions: CalculatorQuestion[] = useMemo(() => {
    if (!page) return [];
    try {
      return JSON.parse(page.calculatorQuestionsJson) as CalculatorQuestion[];
    } catch {
      return [];
    }
  }, [page]);

  const totalRiskScore = useMemo(() => {
    return Object.values(answers).reduce((acc, v) => acc + v, 0);
  }, [answers]);

  const triggerAction = async (
    action:
      | "record_signup"
      | "record_deposit"
      | "record_concierge"
      | "record_interview_confirmed"
      | "record_interview_rejected"
  ) => {
    if (!page) return;
    setSubmittingAction(action);
    try {
      const res = await fetch("/api/validate", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: page.slug,
          action,
          email: email || "founder@company.com",
          depositCents: action === "record_concierge" ? 2500 : selectedDepositCents,
          exposureScore: totalRiskScore,
        }),
      });
      const json = (await res.json()) as {
        validationPage?: ValidationPageRow;
        stripeCheckoutUrl?: string | null;
      };
      if (res.ok && json.validationPage) {
        setPage(json.validationPage);
        if (action === "record_signup") {
          setSignupSuccess(true);
          void trackAppEvent({
            section: `validation_${activeTab}`,
            eventType: "waitlist_signup",
          });
        }
        if (action === "record_concierge") {
          setConciergeSuccess(true);
          void trackAppEvent({
            section: `validation_${activeTab}`,
            eventType: "waitlist_signup",
          });
        }
        if (action === "record_deposit") {
          void trackAppEvent({
            section: `validation_${activeTab}`,
            eventType: "stripe_deposit",
          });
          if (json.stripeCheckoutUrl) {
            window.location.href = json.stripeCheckoutUrl;
            return;
          }
          setDepositSuccess(true);
        }
      }
    } finally {
      setSubmittingAction(null);
    }
  };

  const handleGdprDelete = async () => {
    if (!page || !email.trim()) {
      setGdprDeleteMsg("Enter your email address above to purge stored lead data.");
      return;
    }
    setSubmittingAction("gdpr_delete");
    try {
      const res = await fetch(`/api/validate/${page.slug}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const json = (await res.json()) as { deleted?: boolean; removedRecords?: number; error?: string };
      if (!res.ok) {
        setGdprDeleteMsg(json.error || "Enter a valid email address.");
      } else {
        setGdprDeleteMsg(`1-Click GDPR Purge completed (${json.removedRecords ?? 0} record(s) removed).`);
        setSignupSuccess(false);
        setDepositSuccess(false);
        setConciergeSuccess(false);
      }
    } finally {
      setSubmittingAction(null);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-slate-700">
        <Loader2 className="h-6 w-6 animate-spin text-blue-700" aria-hidden="true" />
        <p className="text-xs font-medium text-slate-600">Loading validation page...</p>
      </div>
    );
  }

  if (error || !page || !landingCopy) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-xs text-rose-900"
      >
        <div className="font-semibold">Validation Page Not Found</div>
        <p className="mt-1">{error}</p>
        <Link
          href="/"
          className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Workspace
        </Link>
      </div>
    );
  }

  const interviewRate =
    page.interviewsTotal > 0
      ? Math.round((page.interviewsConfirmed / page.interviewsTotal) * 100)
      : 0;
  const signupConvRate =
    page.visitorsCount > 0
      ? Number(((page.signupsCount / page.visitorsCount) * 100).toFixed(1))
      : 0;
  const depositConvRate =
    page.signupsCount > 0
      ? Number(((page.depositsCount / page.signupsCount) * 100).toFixed(1))
      : 0;

  return (
    <div className="space-y-6">
      {scan && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs shadow-2xs">
          <div className="flex items-center gap-2 text-slate-700">
            <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-semibold text-white">
              Gate 2 Pilot
            </span>
            <span>
              {scan.countryName} ({scan.countryCode}) · Score:{" "}
              <strong className="font-mono text-slate-900">
                {candidate?.finalScore}/100 ({candidate?.verdict})
              </strong>
            </span>
          </div>
          <div className="no-print flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (typeof window !== "undefined") {
                  navigator.clipboard.writeText(window.location.href);
                  setCopiedShareUrl(true);
                  setTimeout(() => setCopiedShareUrl(false), 2000);
                }
              }}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              {copiedShareUrl ? (
                <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
              )}
              <span>{copiedShareUrl ? "URL Copied" : "Copy Pilot URL"}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Printer className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
              <span>Print / PDF</span>
            </button>
            <Link
              href={`/results/${scan.id}`}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 font-semibold text-blue-700 hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              {t.returnToReport}
            </Link>
          </div>
        </div>
      )}

      {/* Clean Hero Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs sm:p-8">
        <div className="max-w-3xl space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-block rounded border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-700">
              {landingCopy.badgeText}
            </span>
            {landingCopy.nativeHeadlinePrompt && (
              <span className="inline-block rounded border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-medium text-blue-900">
                {landingCopy.nativeHeadlinePrompt}
              </span>
            )}
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            {landingCopy.h1Headline}
          </h1>
          <p className="text-sm leading-relaxed text-slate-600">
            {landingCopy.subheadline}
          </p>
          {landingCopy.nativeCtaLabel && (
            <div className="pt-1">
              <a
                href="#pilot-email"
                className="inline-flex min-h-[40px] items-center rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800"
              >
                {landingCopy.nativeCtaLabel}
              </a>
            </div>
          )}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left 7 Cols: Tabbed Calculator / Scope / Telemetry */}
        <div className="lg:col-span-7">
          <div className="rounded-xl border border-slate-200 bg-white shadow-2xs">
            <div
              role="tablist"
              aria-label="Validation page sections"
              className="flex flex-wrap gap-5 border-b border-slate-200 px-6 pt-3 text-xs"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "calculator"}
                onClick={() => setActiveTab("calculator")}
                className={`inline-flex min-h-[44px] items-center gap-1.5 border-b-2 font-semibold transition ${
                  activeTab === "calculator"
                    ? "border-blue-700 text-blue-700"
                    : "border-transparent text-slate-600 hover:text-slate-900"
                }`}
              >
                <Calculator className="h-4 w-4" aria-hidden="true" />
                <span>{t.tabCalculator}</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "scope"}
                onClick={() => setActiveTab("scope")}
                className={`inline-flex min-h-[44px] items-center gap-1.5 border-b-2 font-semibold transition ${
                  activeTab === "scope"
                    ? "border-blue-700 text-blue-700"
                    : "border-transparent text-slate-600 hover:text-slate-900"
                }`}
              >
                <Layers className="h-4 w-4" aria-hidden="true" />
                <span>{t.tabMvpScope}</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "telemetry"}
                onClick={() => setActiveTab("telemetry")}
                className={`inline-flex min-h-[44px] items-center gap-1.5 border-b-2 font-semibold transition ${
                  activeTab === "telemetry"
                    ? "border-blue-700 text-blue-700"
                    : "border-transparent text-slate-600 hover:text-slate-900"
                }`}
              >
                <TrendingUp className="h-4 w-4" aria-hidden="true" />
                <span>{t.tabTelemetry}</span>
              </button>
            </div>

            <div role="tabpanel" className="p-6 text-xs">
              {activeTab === "calculator" && (
                <div className="space-y-5">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">
                      5-Question Exposure Diagnostic
                    </h2>
                    <p className="text-xs text-slate-600">
                      Select your current setup to compute your exposure score.
                    </p>
                  </div>

                  <div className="space-y-4">
                    {questions.map((q) => (
                      <div key={q.id} className="rounded-lg border border-slate-200 p-4">
                        <div className="font-semibold text-slate-900">{q.question}</div>
                        <div className="mt-2.5 space-y-2">
                          {q.options.map((opt) => {
                            const isChecked = answers[q.id] === opt.riskPoints;
                            return (
                              <button
                                key={opt.label}
                                type="button"
                                aria-pressed={isChecked}
                                onClick={() =>
                                  setAnswers((prev) => ({
                                    ...prev,
                                    [q.id]: opt.riskPoints,
                                  }))
                                }
                                className={`flex min-h-[44px] w-full items-center justify-between rounded-lg border px-3.5 py-2 text-left text-xs transition ${
                                  isChecked
                                    ? "border-blue-700 bg-blue-700 font-semibold text-white"
                                    : "border-slate-200 bg-white text-slate-800 hover:bg-slate-50"
                                }`}
                              >
                                <span>{opt.label}</span>
                                <span
                                  className={`ml-3 shrink-0 font-mono text-[11px] ${
                                    isChecked ? "text-blue-100" : "text-slate-600"
                                  }`}
                                >
                                  +{opt.riskPoints}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between gap-4 rounded-xl bg-slate-900 p-5 text-white">
                    <div>
                      <div className="font-mono text-[11px] uppercase tracking-wider text-slate-300">
                        Diagnostic Output
                      </div>
                      <div className="mt-0.5 text-lg font-bold">
                        Exposure Score: {totalRiskScore} / 100
                      </div>
                      <p className="mt-1 text-xs text-slate-200">
                        {totalRiskScore >= 70
                          ? "High Exposure: Active penalty or audit risk detected."
                          : totalRiskScore >= 45
                            ? "Moderate Exposure: Spreadsheet gaps present."
                            : "Low Exposure: Baseline coverage present."}
                      </p>
                    </div>
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-white font-mono text-lg font-bold text-slate-900 tabular-nums">
                      {totalRiskScore}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === "scope" && (
                <div className="space-y-5">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">
                      3-Step MVP Workflow
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {landingCopy.valuePropCallout}
                    </p>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    {landingCopy.antiFeatureMvpBlocks.map((block) => (
                      <div key={block.step} className="rounded-lg border border-slate-200 p-4">
                        <span className="font-mono text-xs font-bold text-slate-600">
                          Step {block.step}
                        </span>
                        <div className="mt-1 font-semibold text-slate-900">{block.title}</div>
                        <p className="mt-1.5 leading-relaxed text-slate-700">
                          {block.description}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                    <div className="font-semibold text-slate-900">Excluded Anti-Features</div>
                    <ul className="mt-2 space-y-1 text-slate-700">
                      {landingCopy.excludedAntiFeatures.map((ex) => (
                        <li key={ex}>• {ex}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-4 text-[11px] leading-relaxed text-amber-950">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 font-semibold">
                        <ShieldAlert className="h-4 w-4 text-amber-700" aria-hidden="true" />
                        <span>Non-Legal-Advice Disclaimer</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="no-print inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
                      >
                        <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Print / Save Dossier PDF</span>
                      </button>
                    </div>
                    <p className="mt-1 text-amber-900">{landingCopy.nonLegalAdviceDisclaimer}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] font-semibold">
                      <Link href="/privacy" className="text-amber-950 underline">
                        Privacy Policy (GDPR / AVG)
                      </Link>
                      <Link href="/terms" className="text-amber-950 underline">
                        Terms &amp; Liability Boundary
                      </Link>
                      {landingCopy.storePreOrderUrl && (
                        <a
                          href={landingCopy.storePreOrderUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-800 underline"
                        >
                          App Store Pre-Order / Storefront Search
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === "telemetry" && (
                <div className="space-y-3">
                  <div className="rounded-lg border border-slate-200 p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">
                        Gate 1: Interview Pain (&gt;= 60%)
                      </span>
                      <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-xs font-semibold text-emerald-800">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                        {interviewRate}% ({page.interviewsConfirmed}/{page.interviewsTotal})
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-600">
                      <span>Past-behavior discovery calls</span>
                      <button
                        type="button"
                        onClick={() => triggerAction("record_interview_confirmed")}
                        className="inline-flex min-h-[36px] items-center font-semibold text-blue-700 hover:underline"
                      >
                        + Log Confirmed Interview
                      </button>
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-200 p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">
                        Gate 2: {landingCopy.validationTrack === "mobile_app" ? "App Pre-Order / Waitlist" : "Waitlist Conversion"} (&gt;= {landingCopy.gate2SignupTargetPct ?? 5}.0%)
                      </span>
                      <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-xs font-semibold text-emerald-800">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                        {signupConvRate}% ({page.signupsCount}/{page.visitorsCount})
                      </span>
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-200 p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">
                        Gate 2B / 3: {landingCopy.gate2DepositTargetRange ?? "3.5% – 40% of signups"}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-xs font-semibold text-emerald-800">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                        {page.depositsCount} ({depositConvRate}%)
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right 5 Cols: Waitlist + Stripe Deposit */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs">
            <div className="inline-flex items-center gap-1.5 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
              <Lock className="h-3 w-3" aria-hidden="true" />
              Pilot Access
            </div>
            <h3 className="mt-2 text-base font-semibold text-slate-900">
              {t.reserveSlotHeading}
            </h3>
            <p className="mt-1 text-xs text-slate-600">{t.reserveSlotSubheading}</p>

            <div className="mt-5 space-y-5">
              <div>
                <label htmlFor="pilot-email" className="block text-xs font-semibold text-slate-900">
                  {t.workEmailLabel}
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    id="pilot-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="founder@company.com"
                    className="scroll-mt-24 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-xs text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={submittingAction === "record_signup"}
                    onClick={() => triggerAction("record_signup")}
                    className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
                  >
                    <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.joinBtn}</span>
                  </button>
                </div>
                {signupSuccess && (
                  <p className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-emerald-700">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.waitlistAdded}
                  </p>
                )}
              </div>

              <div className="border-t border-slate-100 pt-4">
                <div className="text-xs font-semibold text-slate-900">
                  {t.depositTierLabel}
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {[
                    { cents: 500, label: `${currencySymbol}5 Solo` },
                    { cents: 1500, label: `${currencySymbol}15 Pro` },
                    { cents: 2500, label: `${currencySymbol}25 Team` },
                  ].map((tier) => (
                    <button
                      key={tier.cents}
                      type="button"
                      aria-pressed={selectedDepositCents === tier.cents}
                      onClick={() => setSelectedDepositCents(tier.cents)}
                      className={`min-h-[44px] rounded-lg border font-mono text-xs font-semibold transition ${
                        selectedDepositCents === tier.cents
                          ? "border-blue-700 bg-blue-700 text-white"
                          : "border-slate-200 bg-white text-slate-800 hover:bg-slate-50"
                      }`}
                    >
                      {tier.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={submittingAction === "record_deposit"}
                  onClick={() => triggerAction("record_deposit")}
                  className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
                >
                  {submittingAction === "record_deposit" ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Processing...</span>
                    </>
                  ) : (
                    <>
                      <CreditCard className="h-4 w-4" aria-hidden="true" />
                      <span>
                        Reserve ({currencySymbol}{(selectedDepositCents / 100).toFixed(2)} Refundable)
                      </span>
                    </>
                  )}
                </button>

                {depositSuccess && (
                  <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
                    Refundable {currencySymbol}{(selectedDepositCents / 100).toFixed(2)} deposit recorded.
                  </div>
                )}

                <button
                  type="button"
                  disabled={submittingAction === "record_concierge"}
                  onClick={() => triggerAction("record_concierge")}
                  className="mt-2.5 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 text-xs font-semibold text-blue-900 transition hover:bg-blue-100 disabled:opacity-60"
                >
                  <span>{landingCopy.conciergeOfferLabel ?? "Request Paid Concierge Audit Pilot"}</span>
                </button>

                {conciergeSuccess && (
                  <div className="mt-2 rounded-lg border border-blue-200 bg-blue-50 p-2.5 text-xs font-semibold text-blue-900">
                    Concierge pilot request logged in D1.
                  </div>
                )}

                <div className="mt-4 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    disabled={submittingAction === "gdpr_delete"}
                    onClick={handleGdprDelete}
                    className="text-[11px] font-medium text-slate-500 underline hover:text-rose-700"
                  >
                    1-Click GDPR / AVG Data Deletion (Remove my stored lead record)
                  </button>
                  {gdprDeleteMsg && (
                    <p className="mt-1 text-[11px] font-medium text-slate-700">{gdprDeleteMsg}</p>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
            <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
              <div className="text-[11px] text-slate-600">Gate 1 Pain</div>
              <div className="mt-0.5 font-mono text-sm font-bold text-slate-900 tabular-nums">
                {interviewRate}%
              </div>
              <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                {page.interviewsConfirmed}/{page.interviewsTotal} confirmed
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
              <div className="text-[11px] text-slate-600">Gate 2 Conv</div>
              <div className="mt-0.5 font-mono text-sm font-bold text-blue-700 tabular-nums">
                {signupConvRate}%
              </div>
              <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                {page.signupsCount}/{page.visitorsCount} signups
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
              <div className="text-[11px] text-slate-600">Deposits</div>
              <div className="mt-0.5 font-mono text-sm font-bold text-emerald-700 tabular-nums">
                {page.depositsCount}
              </div>
              <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                {depositConvRate}% funded
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
