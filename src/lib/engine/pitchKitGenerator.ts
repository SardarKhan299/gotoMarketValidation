import type { Top5CandidateRow } from "@/db/schema";
import { CURRENCY_EUR_MULT, getMarketCostBenchmark } from "@/lib/engine/marketingEconomics";

export interface InterviewQuestionItem {
  minuteMark: string;
  phase: string;
  question: string;
  passSignal: string;
}

export interface LandingPageCopy {
  badgeText: string;
  h1Headline: string;
  subheadline: string;
  valuePropCallout: string;
  antiFeatureMvpBlocks: Array<{
    step: string;
    title: string;
    description: string;
  }>;
  excludedAntiFeatures: string[];
  nonLegalAdviceDisclaimer: string;
}

export interface CalculatorQuestion {
  id: string;
  question: string;
  options: Array<{
    label: string;
    riskPoints: number;
  }>;
}

export interface GeneratedPitchKit {
  slug: string;
  locale: string;
  depositCents: number;
  outreachDm: string;
  interviewScript: InterviewQuestionItem[];
  landingCopy: LandingPageCopy;
  calculatorQuestions: CalculatorQuestion[];
}

function getCurrencyUnitMultiplier(currency: string): number {
  return CURRENCY_EUR_MULT[currency] ?? 1;
}

export function buildPitchKitForCandidate(
  candidate: Top5CandidateRow,
  countryCode: string,
  countryName: string
): GeneratedPitchKit {
  const cleanSlugBase = candidate.themeSlug
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const scanHash = candidate.scanId.replace(/^scan_[a-z]+_/i, "").slice(-8).toLowerCase();
  const slug = `${cleanSlugBase}-${scanHash}-r${candidate.rank}`;

  const market = getMarketCostBenchmark(countryCode);
  const sym = market.currencySymbol;
  const mult = getCurrencyUnitMultiplier(market.currency);
  const fmtMoney = (eurVal: number) =>
    `${sym}${Math.round(eurVal * mult).toLocaleString()}`;

  const localeMap: Record<string, string> = {
    US: "en-US",
    UK: "en-GB",
    CA: "en-CA",
    AU: "en-AU",
    NZ: "en-NZ",
    IE: "en-IE",
    SG: "en-SG",
    DE: "de-DE",
    CH: "de-CH",
    NL: "nl-NL",
    FR: "fr-FR",
    SE: "sv-SE",
    NO: "nb-NO",
    DK: "da-DK",
    JP: "ja-JP",
    AE: "en-AE",
  };
  const locale = localeMap[countryCode.toUpperCase()] ?? "en";

  let citedDomains: string[] = [];
  try {
    const urls = JSON.parse(candidate.citedUrlsJson) as string[];
    citedDomains = Array.from(
      new Set(
        urls.map((u) => {
          try {
            return new URL(u).hostname.replace(/^www\./, "");
          } catch {
            return "";
          }
        }).filter(Boolean)
      )
    ).slice(0, 3);
  } catch {
    citedDomains = [];
  }
  const sourceMention =
    citedDomains.length > 0 ? citedDomains.join(", ") : `${countryName} practitioner discussions`;

  const depositText = `${fmtMoney(15)} (${market.currency})`;

  const outreachDm = `Hi [Name], I noticed live threads around "${candidate.problemTitle}" across ${sourceMention} in ${countryName}. We're researching a focused single-workflow verification tool (no bloated ERP/dashboard suite) to eliminate manual spreadsheets and workaround friction. Would you be open to a quick 15-minute past-behavior discovery chat this week? Zero sales pitch — happy to share our ${countryName} exposure calculator directly.`;

  const interviewScript: InterviewQuestionItem[] = [
    {
      minuteMark: "00:00 – 03:00",
      phase: "1. Persona Screener & Context Anchor (Past Behavior Only)",
      question: `Walk me through the very last time you had to deal with ${candidate.problemTitle} in ${countryName}. When was that exact date, and what triggered it?`,
      passSignal:
        "Interviewee cites a concrete incident within the last 30–90 days tied to a real regulatory deadline, client requirement, or financial penalty.",
    },
    {
      minuteMark: "03:00 – 07:00",
      phase: "2. Quantifying the Workaround & Friction",
      question:
        "Show me or describe the exact spreadsheet, app, or manual checklist you used that day. How many hours did it take, and where did it break down?",
      passSignal: `Confirms >= 3 hours/month wasted or active frustration with current alternatives (${candidate.currentAlternatives.slice(
        0,
        90
      )}...).`,
    },
    {
      minuteMark: "07:00 – 11:00",
      phase: "3. Financial Stakes & Hard Forcing Event",
      question:
        "What happens if you ignore this for the next two quarters? Have you or a peer faced a fine, lost contract, or rejected filing?",
      passSignal:
        "Identifies a hard forcing date, statutory fine, tax deduction risk, or frozen client payout.",
    },
    {
      minuteMark: "11:00 – 15:00",
      phase: "4. Willingness-to-Pay & Gate 2 Deposit Commitment",
      question: `What do you currently pay for existing workarounds in ${market.currency}, and would you reserve early access with a refundable ${depositText} pilot deposit today?`,
      passSignal:
        "Confirms current budget allocation and agrees to join the Gate 2 pilot waitlist or refundable deposit tier.",
    },
  ];

  const landingCopy: LandingPageCopy = {
    badgeText: `${countryName} (${countryCode}) • Gate 2 Live Validation Pilot`,
    h1Headline: `Stop Losing Hours & Risking Penalties on ${candidate.problemTitle}`,
    subheadline: candidate.valueProposition,
    valuePropCallout: candidate.problemScenario,
    antiFeatureMvpBlocks: [
      {
        step: "01",
        title: "60-Second Automated Evidence & Data Ingestion",
        description: `Connect or upload your existing ${countryName} records (calendar, invoices, CSV exports, or storefront feeds) with zero ERP migration.`,
      },
      {
        step: "02",
        title: "Deterministic Country Rule & Threshold Verification",
        description: `Instantly cross-checks your data against ${countryName} thresholds and flags compliance or revenue leakage gaps.`,
      },
      {
        step: "03",
        title: "1-Click Audit-Ready Dossier & Action Trigger",
        description:
          "Exports a timestamped, human-verifiable PDF/CSV compliance pack ready for clients, auditors, or automated workflows.",
      },
    ],
    excludedAntiFeatures: [
      "NO bloated double-entry accounting or full ERP migration",
      "NO generic multi-department BI charts or 'vitamin' dashboards",
      "NO unauthorized legal/tax advice (deterministic factual audit trail only)",
    ],
    nonLegalAdviceDisclaimer: `MANDATORY COMPLIANCE DISCLAIMER: This platform is an automated workflow and factual evidence-organization utility for ${countryName} (${countryCode}). It does not constitute formal legal representation, certified tax advisory, or statutory audit certification. Always consult a qualified local professional for binding interpretations.`,
  };

  const calculatorQuestions: CalculatorQuestion[] = [
    {
      id: "q1_forcing_exposure",
      question: `1. How exposed is your ${countryName} operation or household to ${candidate.problemTitle} in the next 6 months?`,
      options: [
        { label: "High exposure — active deadline, audit risk, or monthly penalty", riskPoints: 25 },
        { label: "Moderate exposure — upcoming renewal or quarterly filing", riskPoints: 15 },
        { label: "Low exposure — monitoring for future changes", riskPoints: 5 },
      ],
    },
    {
      id: "q2_current_workaround",
      question: "2. How do you currently track and document this workflow?",
      options: [
        { label: "Ad-hoc Excel / Google Sheets or manual folders reconstructed late", riskPoints: 25 },
        { label: "Generalist accounting/utility app that lacks this specific export", riskPoints: 15 },
        { label: "Dedicated automated dossier with timestamped proof", riskPoints: 5 },
      ],
    },
    {
      id: "q3_hours_spent",
      question: "3. How many hours per month or quarter go into manual reconciliation?",
      options: [
        { label: "6+ hours/month (or full weekend before deadlines)", riskPoints: 20 },
        { label: "2–5 hours/month across fragmented tools", riskPoints: 12 },
        { label: "Under 1 hour/month", riskPoints: 4 },
      ],
    },
    {
      id: "q4_financial_impact",
      question: `4. What is the annual financial stake (${market.currency} fines, lost deductions, or wasted fees)?`,
      options: [
        { label: `${fmtMoney(2500)} – ${fmtMoney(15000)}+ per year at risk`, riskPoints: 20 },
        { label: `${fmtMoney(500)} – ${fmtMoney(2500)} per year at risk`, riskPoints: 12 },
        { label: `Under ${fmtMoney(500)} per year`, riskPoints: 4 },
      ],
    },
    {
      id: "q5_audit_readiness",
      question: "5. If a client or regulator requested verifiable proof today, how fast could you export it?",
      options: [
        { label: "Would take days of manual digging across emails and spreadsheets", riskPoints: 10 },
        { label: "Could assemble within a few hours with manual cleanup", riskPoints: 6 },
        { label: "Instant 1-click export ready right now", riskPoints: 2 },
      ],
    },
  ];

  return {
    slug,
    locale,
    depositCents: 1500,
    outreachDm,
    interviewScript,
    landingCopy,
    calculatorQuestions,
  };
}
