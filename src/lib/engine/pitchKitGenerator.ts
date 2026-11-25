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
  validationTrack?: "mobile_app" | "b2b_saas";
  gate2SignupTargetPct?: number;
  gate2DepositTargetRange?: string;
  conciergeOfferLabel?: string;
  nativeCtaLabel?: string;
  nativeHeadlinePrompt?: string;
  storePreOrderUrl?: string;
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
    ES: "es-ES",
    IT: "it-IT",
    PT: "pt-PT",
    PL: "pl-PL",
    AT: "de-AT",
    BE: "nl-BE",
    KR: "ko-KR",
    IN: "en-IN",
    BR: "pt-BR",
    MX: "es-MX",
    SA: "en-SA",
    ZA: "en-ZA",
  };
  const locale = localeMap[countryCode.toUpperCase()] ?? "en";
  const baseLang = locale.split("-")[0];

  const NATIVE_PROMPTS: Record<
    string,
    {
      label: string;
      dmIntro: string;
      q1: string;
      q2: string;
      q3: string;
      q4: string;
      cta: string;
    }
  > = {
    nl: {
      label: "NL",
      dmIntro: "Hoi [Naam], ik zag recente discussies over",
      q1: "Loop mij eens door de laatste keer dat je hiermee worstelde—wanneer was dat precies?",
      q2: "Laat me eens zien welke Excel-sheet of losse tool je toen gebruikte.",
      q3: "Wat gebeurt er als je dit twee kwartalen negeert (boetes, urenverlies of misgelopen omzet)?",
      q4: "Wat betaal je nu aan alternatieven, en zou een terugbetaalbare pilot-aanbetaling passen?",
      cta: "Bereken gratis mijn Risico & Compliance Score ->",
    },
    de: {
      label: "DE",
      dmIntro: "Hallo [Name], ich habe aktuelle Beiträge zu",
      q1: "Wann sind Sie das letzte Mal auf dieses Problem gestoßen und was war der Auslöser?",
      q2: "Welche Excel-Tabelle oder welches Tool nutzen Sie aktuell als Workaround?",
      q3: "Welche Strafen oder Zeitverluste drohen bei Untätigkeit in den nächsten 2 Quartalen?",
      q4: "Wie hoch ist Ihr aktuelles Budget dafür, und wäre ein erstattungsfähiger Pilot-Deposit interessant?",
      cta: "Kostenlosen Risiko-Score berechnen ->",
    },
    fr: {
      label: "FR",
      dmIntro: "Bonjour [Prénom], j'ai remarqué vos échanges concernant",
      q1: "Décrivez-moi la dernière fois où ce problème s'est posé exactement.",
      q2: "Quel tableur ou outil manuel avez-vous utilisé ce jour-là ?",
      q3: "Quel est l'impact financier ou réglementaire si rien n'est fait d'ici 6 mois ?",
      q4: "Quel budget consacrez-vous aujourd'hui aux alternatives existantes ?",
      cta: "Calculer mon score d'exposition ->",
    },
    es: {
      label: "ES",
      dmIntro: "Hola [Nombre], vi conversaciones recientes sobre",
      q1: "¿Cuándo fue la última vez que enfrentaste este problema y qué lo detonó?",
      q2: "Muéstrame qué hoja de cálculo o herramienta manual usaste ese día.",
      q3: "¿Qué multas o pérdidas ocurren si ignoras esto durante los próximos 6 meses?",
      q4: "¿Cuánto pagas actualmente por alternativas y reservarías un piloto reembolsable?",
      cta: "Calcular mi puntuación de riesgo gratis ->",
    },
    it: {
      label: "IT",
      dmIntro: "Ciao [Nome], ho notato discussioni recenti su",
      q1: "Raccontami l'ultima volta che hai dovuto gestire questo problema.",
      q2: "Quale foglio Excel o strumento manuale hai usato in quel caso?",
      q3: "Quali sanzioni o perdite rischi nei prossimi due trimestri?",
      q4: "Quanto spendi oggi per alternative esistenti?",
      cta: "Calcola gratis il tuo punteggio di rischio ->",
    },
    pt: {
      label: "PT",
      dmIntro: "Olá [Nome], vi discussões recentes sobre",
      q1: "Conte-me sobre a última vez que precisou lidar com isso e o que motivou.",
      q2: "Qual planilha ou ferramenta manual você utilizou naquele dia?",
      q3: "Quais multas ou perdas financeiras ocorrem se isso não for resolvido?",
      q4: "Quanto você paga atualmente por soluções alternativas?",
      cta: "Calcular pontuação de risco gratuitamente ->",
    },
    pl: {
      label: "PL",
      dmIntro: "Cześć [Imię], widziałem dyskusje na temat",
      q1: "Opowiedz o ostatnim razie, gdy pojawił się ten problem i co go wywołało.",
      q2: "Jakiego arkusza Excel lub narzędzia użyłeś wtedy jako obejścia?",
      q3: "Jakie kary lub straty czasu grożą w kolejnych dwóch kwartałach?",
      q4: "Ile obecnie płacisz za istniejące obejścia i narzędzia?",
      cta: "Oblicz bezpłatny wynik ryzyka ->",
    },
    sv: {
      label: "SV",
      dmIntro: "Hej [Namn], jag såg diskussioner om",
      q1: "Berätta om senaste gången du stötte på detta problem.",
      q2: "Vilket kalkylblad eller verktyg använde du då?",
      q3: "Vilka böter eller risker uppstår om inget görs?",
      q4: "Vad betalar du idag för nuvarande lösningar?",
      cta: "Beräkna min risknivå gratis ->",
    },
    nb: {
      label: "NO",
      dmIntro: "Hei [Navn], jeg så innlegg om",
      q1: "Fortell om sist gang du måtte håndtere dette problemet.",
      q2: "Hvilket regneark eller verktøy brukte du som nødløsning?",
      q3: "Hva skjer økonomisk hvis dette utsettes i to kvartaler?",
      q4: "Hva betaler dere i dag for alternativer?",
      cta: "Beregn eksponeringsscore gratis ->",
    },
    da: {
      label: "DA",
      dmIntro: "Hej [Navn], jeg så tråde om",
      q1: "Fortæl om sidste gang I stod med denne udfordring.",
      q2: "Hvilket regneark eller værktøj brugte I den dag?",
      q3: "Hvad koster det i bøder eller spildtid over 6 måneder?",
      q4: "Hvad betaler I i dag for nuværende løsninger?",
      cta: "Beregn gratis min risikoscore ->",
    },
    ja: {
      label: "JA",
      dmIntro: "[お名前]様、最近の課題について拝見いたしました：",
      q1: "直近でこの業務課題に直面した具体的な日付ときっかけを教えてください。",
      q2: "その際、どのExcelや既存ツールで手作業対応されましたか？",
      q3: "今後半年対応しない場合、どのような罰則や工数損失が発生しますか？",
      q4: "現在代替ツールや外注に支払っている年間コストはどの程度ですか？",
      cta: "無料リスク診断スコアを計算する ->",
    },
    ko: {
      label: "KO",
      dmIntro: "[이름]님, 최근 관련 논의에서 다음 주제를 보았습니다:",
      q1: "가장 최근에 이 문제를 겪었던 정확한 시점과 계기를 말씀해 주세요.",
      q2: "그때 어떤 엑셀이나 수작업 도구를 임시로 사용하셨나요?",
      q3: "향후 2분기 동안 방치하면 어떤 과태료나 손실이 발생하나요?",
      q4: "현재 기존 대안 솔루션에 지출 중인 비용은 어느 정도인가요?",
      cta: "무료 리스크 진단 점수 계산하기 ->",
    },
  };
  const native = NATIVE_PROMPTS[baseLang];

  let platforms: string[] = ["Web / SaaS"];
  try {
    platforms = JSON.parse(candidate.platformsJson) as string[];
  } catch {
    platforms = ["Web / SaaS"];
  }
  const isMobilePrimary = !platforms.includes("Web / SaaS");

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

  const depositText = `${fmtMoney(isMobilePrimary ? 10 : 15)} (${market.currency})`;

  const outreachDm = native
    ? `${native.dmIntro} "${candidate.problemTitle}" (${sourceMention}).\n\nHi [Name], I noticed live threads around "${candidate.problemTitle}" across ${sourceMention} in ${countryName}. We're researching a focused single-workflow verification tool (no bloated ERP/dashboard suite) to eliminate manual spreadsheets and workaround friction. Would you be open to a quick 15-minute past-behavior discovery chat this week? Zero sales pitch — happy to share our ${countryName} exposure calculator directly.`
    : `Hi [Name], I noticed live threads around "${candidate.problemTitle}" across ${sourceMention} in ${countryName}. We're researching a focused single-workflow verification tool (no bloated ERP/dashboard suite) to eliminate manual spreadsheets and workaround friction. Would you be open to a quick 15-minute past-behavior discovery chat this week? Zero sales pitch — happy to share our ${countryName} exposure calculator directly.`;

  const withBilingual = (enPrompt: string, nativePrompt?: string) =>
    nativePrompt && native ? `${native.label}: "${nativePrompt}"\nEN: "${enPrompt}"` : enPrompt;

  const interviewScript: InterviewQuestionItem[] = [
    {
      minuteMark: "00:00 – 03:00",
      phase: "1. Persona Screener & Context Anchor (Past Behavior Only)",
      question: withBilingual(
        `Walk me through the very last time you had to deal with ${candidate.problemTitle} in ${countryName}. When was that exact date, and what triggered it?`,
        native?.q1
      ),
      passSignal:
        "Interviewee cites a concrete incident within the last 30–90 days tied to a real regulatory deadline, client requirement, or financial penalty.",
    },
    {
      minuteMark: "03:00 – 07:00",
      phase: "2. Quantifying the Workaround & Friction",
      question: withBilingual(
        "Show me or describe the exact spreadsheet, app, or manual checklist you used that day. How many hours did it take, and where did it break down?",
        native?.q2
      ),
      passSignal: `Confirms >= 3 hours/month wasted or active frustration with current alternatives (${candidate.currentAlternatives.slice(
        0,
        90
      )}...).`,
    },
    {
      minuteMark: "07:00 – 11:00",
      phase: "3. Financial Stakes & Hard Forcing Event",
      question: withBilingual(
        "What happens if you ignore this for the next two quarters? Have you or a peer faced a fine, lost contract, or rejected filing?",
        native?.q3
      ),
      passSignal:
        "Identifies a hard forcing date, statutory fine, tax deduction risk, or frozen client payout.",
    },
    {
      minuteMark: "11:00 – 15:00",
      phase: "4. Willingness-to-Pay & Gate 2 Deposit Commitment",
      question: withBilingual(
        `What do you currently pay for existing workarounds in ${market.currency}, and would you reserve early access with a refundable ${depositText} pilot deposit today?`,
        native?.q4
      ),
      passSignal:
        "Confirms current budget allocation and agrees to join the Gate 2 pilot waitlist or refundable deposit tier.",
    },
  ];

  const landingCopy: LandingPageCopy = {
    badgeText: `${countryName} (${countryCode}) • Gate 2 ${
      isMobilePrimary ? "Mobile App Pre-Order" : "Live Validation Pilot"
    }`,
    h1Headline: `Stop Losing Hours & Risking Penalties on ${candidate.problemTitle}`,
    subheadline: candidate.valueProposition,
    valuePropCallout: candidate.problemScenario,
    validationTrack: isMobilePrimary ? "mobile_app" : "b2b_saas",
    gate2SignupTargetPct: isMobilePrimary ? 8 : 5,
    gate2DepositTargetRange: isMobilePrimary
      ? "3.5% – 20% Founders Lifetime Pass / Pre-Order"
      : "3.5% – 40% Refundable Deposit / Concierge Audit",
    conciergeOfferLabel: isMobilePrimary
      ? `Pre-Register Mobile Beta + Founders Lifetime Pass (${fmtMoney(20)})`
      : `Book Manual Concierge / 100-Record Audit (${fmtMoney(25)})`,
    nativeCtaLabel: native?.cta ?? "Calculate Exposure & Risk Score ->",
    nativeHeadlinePrompt: native
      ? `${native.label}: ${native.cta.replace(/\s*->\s*$/, "")} (${countryName})`
      : undefined,
    storePreOrderUrl: isMobilePrimary
      ? `https://apps.apple.com/${market.countryCode === "UK" ? "gb" : market.countryCode.toLowerCase()}/search?term=${encodeURIComponent(
          candidate.themeSlug.replace(/^[a-z]{2}-/, "").replace(/-/g, " ")
        )}`
      : undefined,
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
