import { resolveDynamicCountryPack } from "@/db/seedCountryPacks";

export interface MarketCostBenchmark {
  countryCode: string;
  countryName: string;
  currency: string;
  currencySymbol: string;
  avgSearchCpc: string;
  avgB2bSocialCpm: string;
  avgAppStoreCpa: string;
  avgIosCpi: string;
  avgAndroidCpi: string;
  costPer1000MobileInstalls: string;
  localizationAndComplianceSetupCost: string;
  minGate2ValidationSprintCost: string;
  recommendedMonthlyLaunchBudget: string;
  marketCompetitivenessIndex: string;
  localPaymentAndTrustRequirements: string;
}

export interface KeywordRankingCostItem {
  keyword: string;
  intentType: "Regulatory Forcing" | "Competitor Alternative" | "Workflow Pain";
  monthlySearchVolume: number;
  seoDifficulty: number; // 0-100
  estimatedTimeToTop3: string;
  googleAdsCpc: string;
  appStoreSearchCpc: string;
  monthlySeoRankingCost: string;
  totalCostToReachTop3: string;
  paid200ClickValidationCost: string;
  howToRankPlaybook: string;
  requiredBacklinksAndAuthority: string;
}

export interface MobileAppInstallEconomics {
  iosCpi: string;
  iosCostPerTap: string;
  androidCpi: string;
  androidCostPerClick: string;
  blendedAsoPlusPaidCpi: string;
  costPerTrialStart: string;
  costPerPaidMobileSubscriber: string;
  budgetFor1000PaidInstalls: string;
  budgetFor1000BlendedInstalls: string;
  asoTitleAndSubtitleKeywords: string;
  asoRankingPlaybook: string;
}

export interface ProductMarketingEconomics {
  currencySymbol: string;
  targetMonthlyArpu: string;
  estimated24MonthLtv: string;
  paidSearchCac: string;
  organicCommunityCac: string;
  blendedCac: string;
  ltvToCacRatio: number;
  passesGate3UnitEconomics: boolean;
  totalKeywordSeoMonthlyCost: string;
  gate2PaidTestSprintCost: string;
  recommendedMonthlyMarketingBudget: string;
  seoExecutionBlueprint: string[];
  mobileAppInstallEconomics: MobileAppInstallEconomics;
  channelBudgetSplit: Array<{
    channel: string;
    sharePct: number;
    monthlySpend: string;
    expectedYield: string;
  }>;
  keywords: KeywordRankingCostItem[];
}

export const MARKET_COST_BENCHMARKS: Record<string, MarketCostBenchmark> = {
  NL: {
    countryCode: "NL",
    countryName: "Netherlands",
    currency: "EUR",
    currencySymbol: "€",
    avgSearchCpc: "€1.75 – €2.90",
    avgB2bSocialCpm: "€14.20",
    avgAppStoreCpa: "€3.10",
    avgIosCpi: "€1.85 / install",
    avgAndroidCpi: "€1.15 / install",
    costPer1000MobileInstalls: "€1,500 (Paid) • €750 (Blended w/ ASO)",
    localizationAndComplianceSetupCost: "€450 (iDEAL + AVG/GDPR + Dutch UI copy)",
    minGate2ValidationSprintCost: "€280 – €420",
    recommendedMonthlyLaunchBudget: "€1,150 / month",
    marketCompetitivenessIndex: "Low-Moderate (Strong Dutch-language moat vs. US SaaS)",
    localPaymentAndTrustRequirements: "Mandatory iDEAL / SEPA checkout, KvK display, Dutch native terminology",
  },
  DE: {
    countryCode: "DE",
    countryName: "Germany",
    currency: "EUR",
    currencySymbol: "€",
    avgSearchCpc: "€2.30 – €3.80",
    avgB2bSocialCpm: "€17.90",
    avgAppStoreCpa: "€3.85",
    avgIosCpi: "€2.35 / install",
    avgAndroidCpi: "€1.45 / install",
    costPer1000MobileInstalls: "€1,900 (Paid) • €950 (Blended w/ ASO)",
    localizationAndComplianceSetupCost: "€850 (Impressum + DSGVO/GoBD + SEPA/Giropay)",
    minGate2ValidationSprintCost: "€380 – €550",
    recommendedMonthlyLaunchBudget: "€1,650 / month",
    marketCompetitivenessIndex: "Moderate (High trust & data-residency barrier protects local entrants)",
    localPaymentAndTrustRequirements: "Strict Impressum, EU Frankfurt hosting disclosure, GoBD compliance badge",
  },
  UK: {
    countryCode: "UK",
    countryName: "United Kingdom",
    currency: "GBP",
    currencySymbol: "£",
    avgSearchCpc: "£2.45 – £4.10",
    avgB2bSocialCpm: "£19.50",
    avgAppStoreCpa: "£4.20",
    avgIosCpi: "£2.50 / install",
    avgAndroidCpi: "£1.55 / install",
    costPer1000MobileInstalls: "£2,025 (Paid) • £1,010 (Blended w/ ASO)",
    localizationAndComplianceSetupCost: "£500 (ICO registration + Faster Payments/Bacs)",
    minGate2ValidationSprintCost: "£350 – £520",
    recommendedMonthlyLaunchBudget: "£1,550 / month",
    marketCompetitivenessIndex: "High (English-language global competition; requires HMRC/UK-statute wedge)",
    localPaymentAndTrustRequirements: "HMRC/ICO terminology alignment, GBP pricing, UK Faster Payments/Stripe",
  },
  US: {
    countryCode: "US",
    countryName: "United States",
    currency: "USD",
    currencySymbol: "$",
    avgSearchCpc: "$3.90 – $6.80",
    avgB2bSocialCpm: "$27.40",
    avgAppStoreCpa: "$6.50",
    avgIosCpi: "$3.80 / install",
    avgAndroidCpi: "$2.25 / install",
    costPer1000MobileInstalls: "$3,025 (Paid) • $1,510 (Blended w/ ASO)",
    localizationAndComplianceSetupCost: "$650 (US LLC + Stripe/ACH + State Privacy notice)",
    minGate2ValidationSprintCost: "$500 – $780",
    recommendedMonthlyLaunchBudget: "$2,400 / month",
    marketCompetitivenessIndex: "Very High (Paid ads expensive; relies on niche compliance calculator SEO + Reddit)",
    localPaymentAndTrustRequirements: "ACH/Card instant checkout, SOC2/HIPAA or IRS form specificity",
  },
  AE: {
    countryCode: "AE",
    countryName: "United Arab Emirates",
    currency: "AED",
    currencySymbol: "AED ",
    avgSearchCpc: "AED 6.20 – AED 11.50",
    avgB2bSocialCpm: "AED 52.00",
    avgAppStoreCpa: "AED 13.50",
    avgIosCpi: "AED 7.80 / install",
    avgAndroidCpi: "AED 4.60 / install",
    costPer1000MobileInstalls: "AED 6,200 (Paid) • AED 3,100 (Blended w/ ASO)",
    localizationAndComplianceSetupCost: "AED 2,200 (Arabic/English RTL + FTA TRN + UAE payment gateway)",
    minGate2ValidationSprintCost: "AED 1,400 – AED 2,100",
    recommendedMonthlyLaunchBudget: "AED 6,200 / month",
    marketCompetitivenessIndex: "Low-Moderate (Under-served Free Zone & FTA SME niche; weak local SaaS SEO)",
    localPaymentAndTrustRequirements: "Bilingual EN/AR invoice templates, AED pricing, UAE Free Zone / Mainland distinction",
  },
  CA: {
    countryCode: "CA",
    countryName: "Canada",
    currency: "CAD",
    currencySymbol: "C$",
    avgSearchCpc: "C$3.20 – C$5.40",
    avgB2bSocialCpm: "C$24.00",
    avgAppStoreCpa: "C$5.20",
    avgIosCpi: "C$3.10 / install",
    avgAndroidCpi: "C$1.95 / install",
    costPer1000MobileInstalls: "C$2,525 (Paid) • C$1,260 (Blended w/ ASO)",
    localizationAndComplianceSetupCost: "C$650 (CRA GST/HST + EN/FR Quebec Bill 96 + Interac/Stripe)",
    minGate2ValidationSprintCost: "C$450 – C$680",
    recommendedMonthlyLaunchBudget: "C$2,100 / month",
    marketCompetitivenessIndex: "Moderate-High (Lower CPC than US; CRA & provincial tax wedges win)",
    localPaymentAndTrustRequirements: "CAD pricing, PIPEDA disclosure, French UI for Quebec commercial targets",
  },
  AU: {
    countryCode: "AU",
    countryName: "Australia",
    currency: "AUD",
    currencySymbol: "A$",
    avgSearchCpc: "A$3.50 – A$5.90",
    avgB2bSocialCpm: "A$26.50",
    avgAppStoreCpa: "A$5.60",
    avgIosCpi: "A$3.35 / install",
    avgAndroidCpi: "A$2.05 / install",
    costPer1000MobileInstalls: "A$2,700 (Paid) • A$1,350 (Blended w/ ASO)",
    localizationAndComplianceSetupCost: "A$700 (ATO BAS/STP + Australian Privacy Act + PayID/Stripe)",
    minGate2ValidationSprintCost: "A$490 – A$720",
    recommendedMonthlyLaunchBudget: "A$2,250 / month",
    marketCompetitivenessIndex: "Moderate (Strong SME SaaS adoption via Xero ecosystem; local STP/ATO gaps)",
    localPaymentAndTrustRequirements: "AUD GST-inclusive pricing, ABN verification, Australian Privacy Principles",
  },
  FR: {
    countryCode: "FR",
    countryName: "France",
    currency: "EUR",
    currencySymbol: "€",
    avgSearchCpc: "€1.95 – €3.30",
    avgB2bSocialCpm: "€15.40",
    avgAppStoreCpa: "€3.40",
    avgIosCpi: "€2.05 / install",
    avgAndroidCpi: "€1.25 / install",
    costPer1000MobileInstalls: "€1,650 (Paid) • €825 (Blended w/ ASO)",
    localizationAndComplianceSetupCost: "€750 (French copy + Factur-X e-invoicing + RGPD/CNIL)",
    minGate2ValidationSprintCost: "€320 – €490",
    recommendedMonthlyLaunchBudget: "€1,400 / month",
    marketCompetitivenessIndex: "Low-Moderate (Mandatory French language & URSSAF/Factur-X compliance moat)",
    localPaymentAndTrustRequirements: "Native French UI, SIRET/SIREN fields, Factur-X & SEPA Carte Bancaire",
  },
  CH: {
    countryCode: "CH",
    countryName: "Switzerland",
    currency: "CHF",
    currencySymbol: "CHF ",
    avgSearchCpc: "CHF 2.80 – CHF 4.90",
    avgB2bSocialCpm: "CHF 21.00",
    avgAppStoreCpa: "CHF 4.40",
    avgIosCpi: "CHF 2.75 / install",
    avgAndroidCpi: "CHF 1.70 / install",
    costPer1000MobileInstalls: "CHF 2,225 (Paid) • CHF 1,110 (Blended w/ ASO)",
    localizationAndComplianceSetupCost: "CHF 950 (Swiss QR-bill + nDSG + DE/FR localization)",
    minGate2ValidationSprintCost: "CHF 420 – CHF 650",
    recommendedMonthlyLaunchBudget: "CHF 1,900 / month",
    marketCompetitivenessIndex: "Low-Moderate (Very high B2B ARPU/WTP; Swiss QR-bill & nDSG barriers)",
    localPaymentAndTrustRequirements: "TWINT / Swiss QR-IBAN invoicing, nDSG data-residency assurance",
  },
  SE: {
    countryCode: "SE",
    countryName: "Sweden",
    currency: "SEK",
    currencySymbol: "kr ",
    avgSearchCpc: "kr 22.00 – kr 38.00",
    avgB2bSocialCpm: "kr 175.00",
    avgAppStoreCpa: "kr 39.00",
    avgIosCpi: "kr 24.00 / install",
    avgAndroidCpi: "kr 14.50 / install",
    costPer1000MobileInstalls: "kr 19,250 (Paid) • kr 9,600 (Blended w/ ASO)",
    localizationAndComplianceSetupCost: "kr 6,500 (BankID/Swish + Skatteverket SIE export)",
    minGate2ValidationSprintCost: "kr 3,800 – kr 5,600",
    recommendedMonthlyLaunchBudget: "kr 16,500 / month",
    marketCompetitivenessIndex: "Low-Moderate (Digital-first SMEs; SIE/Fortnox & BankID integration moat)",
    localPaymentAndTrustRequirements: "Swish / BankID readiness, SIE accounting format support, Swedish VAT",
  },
  NO: {
    countryCode: "NO",
    countryName: "Norway",
    currency: "NOK",
    currencySymbol: "kr ",
    avgSearchCpc: "kr 24.00 – kr 42.00",
    avgB2bSocialCpm: "kr 185.00",
    avgAppStoreCpa: "kr 41.00",
    avgIosCpi: "kr 25.50 / install",
    avgAndroidCpi: "kr 15.50 / install",
    costPer1000MobileInstalls: "kr 20,500 (Paid) • kr 10,250 (Blended w/ ASO)",
    localizationAndComplianceSetupCost: "kr 7,000 (Altinn/EHF + Vipps + Norwegian copy)",
    minGate2ValidationSprintCost: "kr 4,000 – kr 5,900",
    recommendedMonthlyLaunchBudget: "kr 17,500 / month",
    marketCompetitivenessIndex: "Low (High GDP/WTP; non-EU EHF/Altinn rules filter out generic US tools)",
    localPaymentAndTrustRequirements: "Vipps / BankID, EHF Peppol BIS billing, Altinn API compatibility",
  },
  DK: {
    countryCode: "DK",
    countryName: "Denmark",
    currency: "DKK",
    currencySymbol: "kr ",
    avgSearchCpc: "kr 15.50 – kr 27.00",
    avgB2bSocialCpm: "kr 120.00",
    avgAppStoreCpa: "kr 26.00",
    avgIosCpi: "kr 16.00 / install",
    avgAndroidCpi: "kr 9.80 / install",
    costPer1000MobileInstalls: "kr 12,900 (Paid) • kr 6,450 (Blended w/ ASO)",
    localizationAndComplianceSetupCost: "kr 4,500 (Bogføringsloven + NemKonto/MitID)",
    minGate2ValidationSprintCost: "kr 2,600 – kr 3,900",
    recommendedMonthlyLaunchBudget: "kr 11,500 / month",
    marketCompetitivenessIndex: "Low-Moderate (Mandatory Danish Digital Bookkeeping Act forcing event)",
    localPaymentAndTrustRequirements: "Danish Bogføringsloven audit trail, MobilePay/Dankort, CVR lookup",
  },
  IE: {
    countryCode: "IE",
    countryName: "Ireland",
    currency: "EUR",
    currencySymbol: "€",
    avgSearchCpc: "€2.10 – €3.50",
    avgB2bSocialCpm: "€16.00",
    avgAppStoreCpa: "€3.50",
    avgIosCpi: "€2.10 / install",
    avgAndroidCpi: "€1.30 / install",
    costPer1000MobileInstalls: "€1,700 (Paid) • €850 (Blended w/ ASO)",
    localizationAndComplianceSetupCost: "€400 (Revenue ROS/ERR + SEPA + GDPR DPC)",
    minGate2ValidationSprintCost: "€320 – €480",
    recommendedMonthlyLaunchBudget: "€1,350 / month",
    marketCompetitivenessIndex: "Moderate (English market; Revenue ROS & ERR reporting wedges win locally)",
    localPaymentAndTrustRequirements: "Irish CRO/Revenue ROS format exports, SEPA EUR pricing",
  },
  SG: {
    countryCode: "SG",
    countryName: "Singapore",
    currency: "SGD",
    currencySymbol: "S$",
    avgSearchCpc: "S$3.40 – S$5.80",
    avgB2bSocialCpm: "S$25.00",
    avgAppStoreCpa: "S$5.40",
    avgIosCpi: "S$3.20 / install",
    avgAndroidCpi: "S$1.85 / install",
    costPer1000MobileInstalls: "S$2,525 (Paid) • S$1,260 (Blended w/ ASO)",
    localizationAndComplianceSetupCost: "S$750 (InvoiceNow Peppol + PDPA + PayNow/Stripe)",
    minGate2ValidationSprintCost: "S$460 – S$690",
    recommendedMonthlyLaunchBudget: "S$2,100 / month",
    marketCompetitivenessIndex: "Moderate (High SaaS density; IRAS InvoiceNow & PDPA give strong edge)",
    localPaymentAndTrustRequirements: "PayNow QR / SGD pricing, IRAS GST/InvoiceNow & CPF calculation",
  },
  JP: {
    countryCode: "JP",
    countryName: "Japan",
    currency: "JPY",
    currencySymbol: "¥",
    avgSearchCpc: "¥310 – ¥580",
    avgB2bSocialCpm: "¥2,400",
    avgAppStoreCpa: "¥560",
    avgIosCpi: "¥340 / install",
    avgAndroidCpi: "¥210 / install",
    costPer1000MobileInstalls: "¥275,000 (Paid) • ¥137,500 (Blended w/ ASO)",
    localizationAndComplianceSetupCost: "¥110,000 (Japanese UI + Invoice System + Denshi Chobo)",
    minGate2ValidationSprintCost: "¥52,000 – ¥78,000",
    recommendedMonthlyLaunchBudget: "¥230,000 / month",
    marketCompetitivenessIndex: "Low for foreign entrants (Huge Japanese-language & Invoice System moat)",
    localPaymentAndTrustRequirements: "Native Japanese UX, Qualified Invoice Issuer registration number, JCB/Konbini",
  },
  NZ: {
    countryCode: "NZ",
    countryName: "New Zealand",
    currency: "NZD",
    currencySymbol: "NZ$",
    avgSearchCpc: "NZ$2.90 – NZ$4.80",
    avgB2bSocialCpm: "NZ$22.50",
    avgAppStoreCpa: "NZ$4.80",
    avgIosCpi: "NZ$2.85 / install",
    avgAndroidCpi: "NZ$1.75 / install",
    costPer1000MobileInstalls: "NZ$2,300 (Paid) • NZ$1,150 (Blended w/ ASO)",
    localizationAndComplianceSetupCost: "NZ$550 (IRD GST/Payday + NZBN + Privacy Act)",
    minGate2ValidationSprintCost: "NZ$420 – NZ$630",
    recommendedMonthlyLaunchBudget: "NZ$1,850 / month",
    marketCompetitivenessIndex: "Low-Moderate (Ideal fast English validation sandbox with low ad saturation)",
    localPaymentAndTrustRequirements: "NZD GST pricing, IRD payday filing rules, NZ bank/Stripe checkout",
  },
  // Tier-2 Benchmarks
  ES: {
    countryCode: "ES",
    countryName: "Spain",
    currency: "EUR",
    currencySymbol: "€",
    avgSearchCpc: "€0.85 – €1.65",
    avgB2bSocialCpm: "€8.50",
    avgAppStoreCpa: "€1.90",
    avgIosCpi: "€1.20 / install",
    avgAndroidCpi: "€0.65 / install",
    costPer1000MobileInstalls: "€925 (Paid) • €460 (Blended w/ ASO)",
    localizationAndComplianceSetupCost: "€400 (Verifactu AEAT + Bizum/SEPA + Spanish UI)",
    minGate2ValidationSprintCost: "€180 – €310",
    recommendedMonthlyLaunchBudget: "€750 / month",
    marketCompetitivenessIndex: "Low-Moderate (Mandatory Verifactu / Ley Crea y Crece drives SME demand)",
    localPaymentAndTrustRequirements: "Spanish UI, SEPA/Bizum payments, AEAT Verifactu XML readiness",
  },
  IT: {
    countryCode: "IT",
    countryName: "Italy",
    currency: "EUR",
    currencySymbol: "€",
    avgSearchCpc: "€0.95 – €1.80",
    avgB2bSocialCpm: "€9.40",
    avgAppStoreCpa: "€2.10",
    avgIosCpi: "€1.30 / install",
    avgAndroidCpi: "€0.72 / install",
    costPer1000MobileInstalls: "€1,010 (Paid) • €505 (Blended w/ ASO)",
    localizationAndComplianceSetupCost: "€450 (SDI FatturaPA XML + Satispay/SEPA)",
    minGate2ValidationSprintCost: "€200 – €340",
    recommendedMonthlyLaunchBudget: "€820 / month",
    marketCompetitivenessIndex: "Low (Partita IVA & SDI XML requirements lock out US templates)",
    localPaymentAndTrustRequirements: "Fattura Elettronica SDI export, Italian GDPR cookie/privacy notice",
  },
  PT: {
    countryCode: "PT",
    countryName: "Portugal",
    currency: "EUR",
    currencySymbol: "€",
    avgSearchCpc: "€0.65 – €1.35",
    avgB2bSocialCpm: "€7.20",
    avgAppStoreCpa: "€1.65",
    avgIosCpi: "€1.05 / install",
    avgAndroidCpi: "€0.55 / install",
    costPer1000MobileInstalls: "€800 (Paid) • €400 (Blended w/ ASO)",
    localizationAndComplianceSetupCost: "€350 (SAF-T PT / ATCUD + Multibanco/MB Way)",
    minGate2ValidationSprintCost: "€150 – €260",
    recommendedMonthlyLaunchBudget: "€620 / month",
    marketCompetitivenessIndex: "Low (Affordable acquisition + AT ATCUD/SAF-T compliance moat)",
    localPaymentAndTrustRequirements: "MB Way / Multibanco checkout, Portuguese NIF/ATCUD fields",
  },
  PL: {
    countryCode: "PL",
    countryName: "Poland",
    currency: "PLN",
    currencySymbol: "zł",
    avgSearchCpc: "zł 2.40 – zł 5.20",
    avgB2bSocialCpm: "zł 28.00",
    avgAppStoreCpa: "zł 6.50",
    avgIosCpi: "zł 4.20 / install",
    avgAndroidCpi: "zł 2.10 / install",
    costPer1000MobileInstalls: "zł 3,150 (Paid) • zł 1,575 (Blended w/ ASO)",
    localizationAndComplianceSetupCost: "zł 1,600 (KSeF API + BLIK/Przelewy24 + Polish UI)",
    minGate2ValidationSprintCost: "zł 700 – zł 1,100",
    recommendedMonthlyLaunchBudget: "zł 2,800 / month",
    marketCompetitivenessIndex: "Low-Moderate (Mandatory KSeF e-invoicing unlocks massive JDG adoption)",
    localPaymentAndTrustRequirements: "Mandatory BLIK / Przelewy24 support, KSeF XML & JPK_VAT formatting",
  },
  AT: {
    countryCode: "AT",
    countryName: "Austria",
    currency: "EUR",
    currencySymbol: "€",
    avgSearchCpc: "€1.85 – €3.20",
    avgB2bSocialCpm: "€15.40",
    avgAppStoreCpa: "€3.30",
    avgIosCpi: "€2.05 / install",
    avgAndroidCpi: "€1.25 / install",
    costPer1000MobileInstalls: "€1,650 (Paid) • €825 (Blended w/ ASO)",
    localizationAndComplianceSetupCost: "€600 (RKSV + Impressum + EPS/SEPA)",
    minGate2ValidationSprintCost: "€310 – €460",
    recommendedMonthlyLaunchBudget: "€1,280 / month",
    marketCompetitivenessIndex: "Low (DACH purchasing power with lower CPCs than Germany)",
    localPaymentAndTrustRequirements: "Austrian Impressum, RKSV signature/FinanzOnline compliance",
  },
  BE: {
    countryCode: "BE",
    countryName: "Belgium",
    currency: "EUR",
    currencySymbol: "€",
    avgSearchCpc: "€1.70 – €2.95",
    avgB2bSocialCpm: "€14.50",
    avgAppStoreCpa: "€3.10",
    avgIosCpi: "€1.85 / install",
    avgAndroidCpi: "€1.10 / install",
    costPer1000MobileInstalls: "€1,475 (Paid) • €740 (Blended w/ ASO)",
    localizationAndComplianceSetupCost: "€550 (Peppol B2B 2026 + Bancontact + NL/FR UI)",
    minGate2ValidationSprintCost: "€280 – €430",
    recommendedMonthlyLaunchBudget: "€1,180 / month",
    marketCompetitivenessIndex: "Low (Mandatory Belgian Peppol B2B 2026 drives urgent SME switching)",
    localPaymentAndTrustRequirements: "Bancontact/Payconiq payment support, Peppol BIS 3.0 compliance",
  },
  KR: {
    countryCode: "KR",
    countryName: "South Korea",
    currency: "KRW",
    currencySymbol: "₩",
    avgSearchCpc: "₩900 – ₩2,200",
    avgB2bSocialCpm: "₩11,500",
    avgAppStoreCpa: "₩2,800",
    avgIosCpi: "₩1,750 / install",
    avgAndroidCpi: "₩980 / install",
    costPer1000MobileInstalls: "₩1,365,000 (Paid) • ₩680,000 (Blended w/ ASO)",
    localizationAndComplianceSetupCost: "₩650,000 (Hometax XML + KakaoPay/NaverPay + Korean UI)",
    minGate2ValidationSprintCost: "₩320,000 – ₩520,000",
    recommendedMonthlyLaunchBudget: "₩1,450,000 / month",
    marketCompetitivenessIndex: "Low for foreign entrants (Strong Korean UX & PIPA privacy moat)",
    localPaymentAndTrustRequirements: "KakaoPay / NaverPay / domestic card gateway, PIPA privacy compliance",
  },
  IN: {
    countryCode: "IN",
    countryName: "India",
    currency: "INR",
    currencySymbol: "₹",
    avgSearchCpc: "₹18 – ₹55",
    avgB2bSocialCpm: "₹180",
    avgAppStoreCpa: "₹45",
    avgIosCpi: "₹65 / install",
    avgAndroidCpi: "₹18 / install",
    costPer1000MobileInstalls: "₹41,500 (Paid) • ₹19,500 (Blended w/ ASO)",
    localizationAndComplianceSetupCost: "₹22,000 (UPI Autopay + GSTN e-invoice + DPDP Act)",
    minGate2ValidationSprintCost: "₹8,500 – ₹15,000",
    recommendedMonthlyLaunchBudget: "₹45,000 / month",
    marketCompetitivenessIndex: "High volume, ultra-low CPI (Needs UPI mandate & GST-native workflow)",
    localPaymentAndTrustRequirements: "UPI / Razorpay e-mandate pricing, GSTIN invoice generation",
  },
  BR: {
    countryCode: "BR",
    countryName: "Brazil",
    currency: "BRL",
    currencySymbol: "R$",
    avgSearchCpc: "R$ 1.80 – R$ 4.50",
    avgB2bSocialCpm: "R$ 22.00",
    avgAppStoreCpa: "R$ 5.20",
    avgIosCpi: "R$ 4.80 / install",
    avgAndroidCpi: "R$ 1.90 / install",
    costPer1000MobileInstalls: "R$ 3,350 (Paid) • R$ 1,650 (Blended w/ ASO)",
    localizationAndComplianceSetupCost: "R$ 1,800 (PIX Automático + NFS-e/NF-e + LGPD)",
    minGate2ValidationSprintCost: "R$ 650 – R$ 1,100",
    recommendedMonthlyLaunchBudget: "R$ 3,200 / month",
    marketCompetitivenessIndex: "Moderate (Complex municipal NFS-e + PIX billing creates high defensibility)",
    localPaymentAndTrustRequirements: "Mandatory PIX / Boleto checkout, CNPJ validation & LGPD privacy policy",
  },
  MX: {
    countryCode: "MX",
    countryName: "Mexico",
    currency: "MXN",
    currencySymbol: "MX$",
    avgSearchCpc: "MX$ 8.50 – MX$ 22.00",
    avgB2bSocialCpm: "MX$ 95.00",
    avgAppStoreCpa: "MX$ 24.00",
    avgIosCpi: "MX$ 22.00 / install",
    avgAndroidCpi: "MX$ 9.50 / install",
    costPer1000MobileInstalls: "MX$ 15,750 (Paid) • MX$ 7,850 (Blended w/ ASO)",
    localizationAndComplianceSetupCost: "MX$ 6,500 (SAT CFDI 4.0 PAC + SPEI + Spanish UX)",
    minGate2ValidationSprintCost: "MX$ 2,800 – MX$ 4,600",
    recommendedMonthlyLaunchBudget: "MX$ 12,500 / month",
    marketCompetitivenessIndex: "Low-Moderate (Mandatory SAT CFDI 4.0 / Carta Porte builds strong SME lock-in)",
    localPaymentAndTrustRequirements: "SAT RFC validation, CFDI 4.0 XML timbrado, SPEI / MercadoPago",
  },
  SA: {
    countryCode: "SA",
    countryName: "Saudi Arabia",
    currency: "SAR",
    currencySymbol: "SAR ",
    avgSearchCpc: "SAR 4.50 – SAR 9.80",
    avgB2bSocialCpm: "SAR 38.00",
    avgAppStoreCpa: "SAR 11.00",
    avgIosCpi: "SAR 6.80 / install",
    avgAndroidCpi: "SAR 3.40 / install",
    costPer1000MobileInstalls: "SAR 5,100 (Paid) • SAR 2,550 (Blended w/ ASO)",
    localizationAndComplianceSetupCost: "SAR 2,200 (ZATCA Phase 2 QR/XML + Mada + Arabic RTL)",
    minGate2ValidationSprintCost: "SAR 1,100 – SAR 1,800",
    recommendedMonthlyLaunchBudget: "SAR 4,800 / month",
    marketCompetitivenessIndex: "Low-Moderate (ZATCA Fatoora Phase 2 mandate creates urgent SME buying)",
    localPaymentAndTrustRequirements: "Mada / Apple Pay checkout, ZATCA UBL XML e-invoicing, PDPL residency",
  },
  ZA: {
    countryCode: "ZA",
    countryName: "South Africa",
    currency: "ZAR",
    currencySymbol: "R",
    avgSearchCpc: "R8.50 – R21.00",
    avgB2bSocialCpm: "R88.00",
    avgAppStoreCpa: "R24.00",
    avgIosCpi: "R18.50 / install",
    avgAndroidCpi: "R8.20 / install",
    costPer1000MobileInstalls: "R13,350 (Paid) • R6,650 (Blended w/ ASO)",
    localizationAndComplianceSetupCost: "R5,500 (SARS eFiling + POPIA + Ozow/PayFast)",
    minGate2ValidationSprintCost: "R2,600 – R4,200",
    recommendedMonthlyLaunchBudget: "R11,500 / month",
    marketCompetitivenessIndex: "Low-Moderate (English market with low ad saturation & strong ZAR WTP)",
    localPaymentAndTrustRequirements: "ZAR PayFast / Instant EFT checkout, SARS VAT & POPIA compliance",
  },
};

const THEME_ECONOMICS_MAP: Record<string, ProductMarketingEconomics> = {
  "nl-wet-dba-freelance-audit-trail": {
    currencySymbol: "€",
    targetMonthlyArpu: "€29 / mo",
    estimated24MonthLtv: "€522",
    paidSearchCac: "€58",
    organicCommunityCac: "€12",
    blendedCac: "€30",
    ltvToCacRatio: 17.4,
    passesGate3UnitEconomics: true,
    totalKeywordSeoMonthlyCost: "€420 / mo",
    gate2PaidTestSprintCost: "€340 (200 high-intent clicks)",
    recommendedMonthlyMarketingBudget: "€1,100 / mo",
    seoExecutionBlueprint: [
      "1. Free Interactive Tool Wedge: Publish a public 'Wet DBA Schijnzelfstandigheid 5-Minuten Risico Calculator' at /calculator/wet-dba with FAQPage & SoftwareApplication JSON-LD schema.",
      "2. Programmatic Sector Landing Pages: Generate 15 occupation-specific Dutch pages (e.g., 'Wet DBA ZZP IT Developer', 'Wet DBA ZZP Bouw & Zorg') targeting low-KD long-tail queries.",
      "3. Local NL Authority Backlinks: Earn 6–10 Dutch .nl backlinks via guest checklists on Higherlevel.nl, Startups.nl, and ZZP bookkeeper partner directories.",
    ],
    mobileAppInstallEconomics: {
      iosCpi: "€1.90 / install",
      iosCostPerTap: "€1.15 / tap (60% tap-to-install CVR on Apple Search Ads NL)",
      androidCpi: "€1.20 / install",
      androidCostPerClick: "€0.78 / click (65% click-to-install CVR on Google Play Ads NL)",
      blendedAsoPlusPaidCpi: "€0.78 / install",
      costPerTrialStart: "€4.35 / free trial (18% install-to-trial)",
      costPerPaidMobileSubscriber: "€14.50 / paid subscriber",
      budgetFor1000PaidInstalls: "€1,550 (500 iOS + 500 Android paid installs)",
      budgetFor1000BlendedInstalls: "€780 (500 paid + 500 organic ASO installs)",
      asoTitleAndSubtitleKeywords: "Title: 'DBA Dossier: ZZP Controle' • Subtitle: 'Uren, Opdrachtgevers & Bewijs'",
      asoRankingPlaybook:
        "Target Dutch `/nl/` storefront category 'Business/Finance'. Drive 25 verified ZZP pilot reviews in week 1 via r/ZZP beta testers to rank Top-3 for 'Wet DBA' and 'ZZP dossier' (zero local mobile app competitors currently use 'Wet DBA' in their App Store title).",
    },
    channelBudgetSplit: [
      {
        channel: "Google Search & Apple/Play Store Ads (Exact-Match Wet DBA)",
        sharePct: 45,
        monthlySpend: "€495 / mo",
        expectedYield: "~285 clicks / 160 app installs -> 22 pilot signups",
      },
      {
        channel: "Programmatic SEO & Free Wet DBA Risk Calculator",
        sharePct: 38,
        monthlySpend: "€420 / mo",
        expectedYield: "Top-3 NL ranking on 3 compliance queries within 60 days",
      },
      {
        channel: "r/ZZP, Higherlevel.nl & Bookkeeper Partner Seeding",
        sharePct: 17,
        monthlySpend: "€185 / mo",
        expectedYield: "15+ organic discovery calls & referral loop",
      },
    ],
    keywords: [
      {
        keyword: "wet dba schijnzelfstandigheid controle tool",
        intentType: "Regulatory Forcing",
        monthlySearchVolume: 2400,
        seoDifficulty: 21,
        estimatedTimeToTop3: "1.5 – 2.5 mos",
        googleAdsCpc: "€1.75",
        appStoreSearchCpc: "€1.15",
        monthlySeoRankingCost: "€150 / mo",
        totalCostToReachTop3: "€300 total (2 mos)",
        paid200ClickValidationCost: "€350",
        howToRankPlaybook:
          "Embed interactive 5-question Belastingdienst independence score calculator above the fold + downloadable sample PDF audit dossier.",
        requiredBacklinksAndAuthority: "5–7 Dutch .nl backlinks (Higherlevel.nl, ZZP forums, KvK partner blog)",
      },
      {
        keyword: "zzp zelfstandigheid bewijs dossier belastingdienst",
        intentType: "Workflow Pain",
        monthlySearchVolume: 1600,
        seoDifficulty: 18,
        estimatedTimeToTop3: "1 – 2 mos",
        googleAdsCpc: "€1.55",
        appStoreSearchCpc: "€1.05",
        monthlySeoRankingCost: "€135 / mo",
        totalCostToReachTop3: "€200 total (1.5 mos)",
        paid200ClickValidationCost: "€310",
        howToRankPlaybook:
          "Publish step-by-step 'Belastingdienst Controle Checklist 2026/2027' showing exact evidence artifacts inspectors request (calendar logs, client split %, non-subordination proof).",
        requiredBacklinksAndAuthority: "3–5 referring domains + active r/ZZP thread citations",
      },
      {
        keyword: "moneybird alternatief zzp wet dba uren",
        intentType: "Competitor Alternative",
        monthlySearchVolume: 880,
        seoDifficulty: 27,
        estimatedTimeToTop3: "2 – 3 mos",
        googleAdsCpc: "€1.95",
        appStoreSearchCpc: "€1.30",
        monthlySeoRankingCost: "€135 / mo",
        totalCostToReachTop3: "€340 total (2.5 mos)",
        paid200ClickValidationCost: "€390",
        howToRankPlaybook:
          "Create side-by-side comparison table ('Moneybird vs. Wet DBA Audit Dossier') highlighting missing multi-client ratio alerts and independence proof exports.",
        requiredBacklinksAndAuthority: "6–8 SaaS directory & Dutch freelancer blog links",
      },
    ],
  },
  "nl-salderingsregeling-2027-solar-roi-optimizer": {
    currencySymbol: "€",
    targetMonthlyArpu: "€9.99 / mo (€99/yr)",
    estimated24MonthLtv: "€198",
    paidSearchCac: "€26",
    organicCommunityCac: "€7",
    blendedCac: "€15",
    ltvToCacRatio: 13.2,
    passesGate3UnitEconomics: true,
    totalKeywordSeoMonthlyCost: "€360 / mo",
    gate2PaidTestSprintCost: "€270 (200 high-intent clicks)",
    recommendedMonthlyMarketingBudget: "€950 / mo",
    seoExecutionBlueprint: [
      "1. Supplier Penalty Calculator Pages: Publish programmatic calculators for each Dutch energy supplier ('Vandebron Terugleverkosten 2027 Berekenen', 'Essent', 'Eneco', 'Budget Energie').",
      "2. P1 Smart Meter Curtain Guides: Publish hardware-agnostic curtailment guides for Enphase, SolarEdge, and GoodWe inverters.",
      "3. Tweakers.net & Radar Authority Seeding: Share live EPEX negative-price backtest charts in Tweakers Duurzame Energie topics.",
    ],
    mobileAppInstallEconomics: {
      iosCpi: "€1.45 / install",
      iosCostPerTap: "€0.95 / tap (65% tap-to-install CVR on Apple Search Ads NL)",
      androidCpi: "€0.90 / install",
      androidCostPerClick: "€0.62 / click (68% click-to-install CVR on Google Play Ads NL)",
      blendedAsoPlusPaidCpi: "€0.55 / install",
      costPerTrialStart: "€2.75 / free trial (20% install-to-trial)",
      costPerPaidMobileSubscriber: "€9.80 / paid subscriber",
      budgetFor1000PaidInstalls: "€1,175 (500 iOS + 500 Android paid installs)",
      budgetFor1000BlendedInstalls: "€550 (with Tweakers/ASO organic velocity)",
      asoTitleAndSubtitleKeywords: "Title: 'Zonnepanelen 2027 & P1' • Subtitle: 'Stop Terugleverkosten & Salderen'",
      asoRankingPlaybook:
        "Optimize for 'terugleverkosten', 'salderen 2027', and 'P1 meter' in `/nl/` Utilities category. Use before/after euro-savings screenshots showing automatic inverter curtailment during negative EPEX hours.",
    },
    channelBudgetSplit: [
      {
        channel: "Apple Search Ads & Google Play UAC (Solar P1 Queries)",
        sharePct: 48,
        monthlySpend: "€455 / mo",
        expectedYield: "~390 mobile installs -> 38 paid Energy+ subscribers",
      },
      {
        channel: "Interactive Terugleverkosten 2027 SEO Calculator",
        sharePct: 38,
        monthlySpend: "€360 / mo",
        expectedYield: "Ranks Top-3 for supplier feed-in penalty queries",
      },
      {
        channel: "Tweakers.net Duurzame Energie & r/DutchFIRE Threads",
        sharePct: 14,
        monthlySpend: "€135 / mo",
        expectedYield: "High-trust early adopter hardware-agnostic testers",
      },
    ],
    keywords: [
      {
        keyword: "terugleverkosten zonnepanelen 2027 berekenen app",
        intentType: "Regulatory Forcing",
        monthlySearchVolume: 5400,
        seoDifficulty: 26,
        estimatedTimeToTop3: "2 – 3 mos",
        googleAdsCpc: "€1.35",
        appStoreSearchCpc: "€0.95",
        monthlySeoRankingCost: "€140 / mo",
        totalCostToReachTop3: "€350 total (2.5 mos)",
        paid200ClickValidationCost: "€270",
        howToRankPlaybook:
          "Interactive kWh feed-in tier calculator pre-loaded with 2026/2027 Essent, Eneco, Vandebron & Vattenfall penalty tables + direct iOS/Android app install banner.",
        requiredBacklinksAndAuthority: "6–9 links from Dutch solar installer blogs & Tweakers wiki",
      },
      {
        keyword: "salderingsregeling stopt 2027 omvormer uitschakelen p1",
        intentType: "Workflow Pain",
        monthlySearchVolume: 3100,
        seoDifficulty: 19,
        estimatedTimeToTop3: "1.5 – 2 mos",
        googleAdsCpc: "€1.20",
        appStoreSearchCpc: "€0.85",
        monthlySeoRankingCost: "€110 / mo",
        totalCostToReachTop3: "€190 total (1.7 mos)",
        paid200ClickValidationCost: "€240",
        howToRankPlaybook:
          "Step-by-step wiring & API guide showing how P1 smart-meter dongles auto-pause solar export when spot prices drop below €0.00/kWh.",
        requiredBacklinksAndAuthority: "4–6 smart-home / Home Assistant NL community citations",
      },
      {
        keyword: "homewizard energy plus alternatief dynamische tarieven",
        intentType: "Competitor Alternative",
        monthlySearchVolume: 1250,
        seoDifficulty: 24,
        estimatedTimeToTop3: "2 mos",
        googleAdsCpc: "€1.45",
        appStoreSearchCpc: "€1.05",
        monthlySeoRankingCost: "€110 / mo",
        totalCostToReachTop3: "€220 total (2 mos)",
        paid200ClickValidationCost: "€290",
        howToRankPlaybook:
          "Comparison page showing works-with-any-P1-dongle compatibility and automated supplier penalty-tier avoidance vs. passive graphs.",
        requiredBacklinksAndAuthority: "5–7 Dutch tech & energy comparison blog links",
      },
    ],
  },
  "nl-zzp-urencriterium-1225-proof-automation": {
    currencySymbol: "€",
    targetMonthlyArpu: "€19 / mo",
    estimated24MonthLtv: "€365",
    paidSearchCac: "€44",
    organicCommunityCac: "€11",
    blendedCac: "€24",
    ltvToCacRatio: 15.2,
    passesGate3UnitEconomics: true,
    totalKeywordSeoMonthlyCost: "€390 / mo",
    gate2PaidTestSprintCost: "€320 (200 high-intent clicks)",
    recommendedMonthlyMarketingBudget: "€1,020 / mo",
    seoExecutionBlueprint: [
      "1. Urencriterium 1.225-Uur Audit Test Tool: Free Google/Outlook Calendar read-only estimator that tells a ZZP'er how many direct vs. indirect hours they already have this year.",
      "2. Tax-Season Long-Tail Guides: Target Belastingdienst disallowed-hours rulings ('Welke indirecte uren tellen mee voor urencriterium?').",
      "3. Bookkeeper Co-Branded Portal: Give Dutch ZZP accountants a free link to audit client hours before filing IB returns.",
    ],
    mobileAppInstallEconomics: {
      iosCpi: "€1.75 / install",
      iosCostPerTap: "€1.10 / tap (62% tap-to-install CVR)",
      androidCpi: "€1.10 / install",
      androidCostPerClick: "€0.72 / click (65% click-to-install CVR)",
      blendedAsoPlusPaidCpi: "€0.68 / install",
      costPerTrialStart: "€3.75 / free trial",
      costPerPaidMobileSubscriber: "€12.80 / paid subscriber",
      budgetFor1000PaidInstalls: "€1,425 (500 iOS + 500 Android paid installs)",
      budgetFor1000BlendedInstalls: "€680 (with ASO & bookkeeper referrals)",
      asoTitleAndSubtitleKeywords: "Title: '1225 Uur: ZZP Urencriterium' • Subtitle: 'Agenda & Rit Bewijs Belasting'",
      asoRankingPlaybook:
        "Rank #1 in `/nl/` App Store & Google Play for 'urencriterium' and '1225 uur' (incumbents like Toggl/Clockify only target generic English 'time tracker' terms).",
    },
    channelBudgetSplit: [
      {
        channel: "Google & iOS/Android Search Ads (1225 Urencriterium)",
        sharePct: 46,
        monthlySpend: "€470 / mo",
        expectedYield: "~290 clicks / 185 app installs -> 24 active trials",
      },
      {
        channel: "SEO Urencriterium Bewijslast Checklist & Templates",
        sharePct: 38,
        monthlySpend: "€390 / mo",
        expectedYield: "Captures tax-season Zelfstandigenaftrek searchers",
      },
      {
        channel: "Dutch Bookkeeper & ZZP Community Seeding",
        sharePct: 16,
        monthlySpend: "€160 / mo",
        expectedYield: "Direct accountant referrals before IB filing deadlines",
      },
    ],
    keywords: [
      {
        keyword: "urencriterium 1225 uur bewijzen belastingdienst",
        intentType: "Regulatory Forcing",
        monthlySearchVolume: 2900,
        seoDifficulty: 22,
        estimatedTimeToTop3: "2 mos",
        googleAdsCpc: "€1.60",
        appStoreSearchCpc: "€1.10",
        monthlySeoRankingCost: "€140 / mo",
        totalCostToReachTop3: "€280 total (2 mos)",
        paid200ClickValidationCost: "€320",
        howToRankPlaybook:
          "Publish official Belastingdienst jurisprudence breakdown + 1-click Calendar-to-1225-Hour gap calculator.",
        requiredBacklinksAndAuthority: "5–7 Dutch accounting & ZZP portal backlinks",
      },
      {
        keyword: "indirecte uren zzp automatisch bijhouden google agenda",
        intentType: "Workflow Pain",
        monthlySearchVolume: 1400,
        seoDifficulty: 17,
        estimatedTimeToTop3: "1.5 mos",
        googleAdsCpc: "€1.45",
        appStoreSearchCpc: "€0.98",
        monthlySeoRankingCost: "€125 / mo",
        totalCostToReachTop3: "€190 total (1.5 mos)",
        paid200ClickValidationCost: "€290",
        howToRankPlaybook:
          "Tutorial + video demo showing automatic classification of acquisition emails, calendar calls, and admin time into indirect hours.",
        requiredBacklinksAndAuthority: "3–5 productivity & ZZP blog citations",
      },
      {
        keyword: "timechimp toggl alternatief zzp urencriterium",
        intentType: "Competitor Alternative",
        monthlySearchVolume: 760,
        seoDifficulty: 25,
        estimatedTimeToTop3: "2.5 mos",
        googleAdsCpc: "€1.85",
        appStoreSearchCpc: "€1.25",
        monthlySeoRankingCost: "€125 / mo",
        totalCostToReachTop3: "€310 total (2.5 mos)",
        paid200ClickValidationCost: "€370",
        howToRankPlaybook:
          "Comparison page contrasting passive calendar/email reconstruction against manual start/stop timers.",
        requiredBacklinksAndAuthority: "5–7 SaaS comparison & forum links",
      },
    ],
  },
  "nl-acm-greenwashing-claims-scanner": {
    currencySymbol: "€",
    targetMonthlyArpu: "€79 / mo",
    estimated24MonthLtv: "€1,420",
    paidSearchCac: "€145",
    organicCommunityCac: "€38",
    blendedCac: "€81",
    ltvToCacRatio: 17.5,
    passesGate3UnitEconomics: true,
    totalKeywordSeoMonthlyCost: "€480 / mo",
    gate2PaidTestSprintCost: "€460 (200 high-intent clicks)",
    recommendedMonthlyMarketingBudget: "€1,380 / mo",
    seoExecutionBlueprint: [
      "1. Live URL Green-Claim Scanner Lead Magnet: Let any Dutch webshop paste a product URL to scan for prohibited ACM phrases ('duurzaam', 'eco', 'CO2-neutraal').",
      "2. ACM Leidraad Rulebook Directory: Create dedicated pages for each of the 5 ACM Sustainability Claims rules with before/after compliant copy.",
      "3. Shopify App Store & Emerce PR: Optimize for Shopify App Store NL search and publish benchmark stats on Dutch fashion/cosmetics webshops.",
    ],
    mobileAppInstallEconomics: {
      iosCpi: "€2.40 / install (Companion Merchant Alert App)",
      iosCostPerTap: "€1.60 / tap",
      androidCpi: "€1.65 / install",
      androidCostPerClick: "€1.10 / click",
      blendedAsoPlusPaidCpi: "€1.15 / install",
      costPerTrialStart: "€8.50 / merchant trial",
      costPerPaidMobileSubscriber: "€38.00 / paid merchant (Web + Mobile)",
      budgetFor1000PaidInstalls: "€2,025 (or €450 for 150 Shopify App Store installs)",
      budgetFor1000BlendedInstalls: "€980 (primarily Web/Shopify App Store + iOS companion)",
      asoTitleAndSubtitleKeywords: "Title: 'ACM GreenCheck Webshop' • Subtitle: 'Duurzaamheidsclaims & EU Audit'",
      asoRankingPlaybook:
        "Primary distribution via Shopify App Store & WooCommerce plugin directory (`€1.80 / plugin install`), supplemented by iOS companion app for compliance push alerts.",
    },
    channelBudgetSplit: [
      {
        channel: "Google Search & Shopify App Store Ads",
        sharePct: 48,
        monthlySpend: "€660 / mo",
        expectedYield: "~260 merchant clicks -> 14 free store URL scans",
      },
      {
        channel: "ACM Duurzaamheidsclaims Linter SEO Landing Pages",
        sharePct: 35,
        monthlySpend: "€480 / mo",
        expectedYield: "Top-3 rank on ACM greenwashing enforcement queries",
      },
      {
        channel: "Shopify NL Agencies & WebwinkelKeur Partner Outreach",
        sharePct: 17,
        monthlySpend: "€240 / mo",
        expectedYield: "Agency co-selling to 250+ SKU Dutch webshops",
      },
    ],
    keywords: [
      {
        keyword: "acm leidraad duurzaamheidsclaims webshop controle",
        intentType: "Regulatory Forcing",
        monthlySearchVolume: 920,
        seoDifficulty: 16,
        estimatedTimeToTop3: "1 – 2 mos",
        googleAdsCpc: "€2.30",
        appStoreSearchCpc: "€1.60",
        monthlySeoRankingCost: "€160 / mo",
        totalCostToReachTop3: "€240 total (1.5 mos)",
        paid200ClickValidationCost: "€460",
        howToRankPlaybook:
          "Free instant single-URL ACM sustainability claim linter + downloadable 2026/2027 ACM compliance scorecard.",
        requiredBacklinksAndAuthority: "4–6 Dutch e-commerce agency & legal-tech blog links",
      },
      {
        keyword: "eu greenwashing richtlijn boete webwinkel teksten",
        intentType: "Regulatory Forcing",
        monthlySearchVolume: 1150,
        seoDifficulty: 20,
        estimatedTimeToTop3: "1.5 – 2.5 mos",
        googleAdsCpc: "€2.15",
        appStoreSearchCpc: "€1.50",
        monthlySeoRankingCost: "€160 / mo",
        totalCostToReachTop3: "€320 total (2 mos)",
        paid200ClickValidationCost: "€430",
        howToRankPlaybook:
          "Publish annotated directory of real ACM enforcement fines and forbidden vs. approved product badge phrasing.",
        requiredBacklinksAndAuthority: "5–7 retail trade portal & Emerce community links",
      },
      {
        keyword: "shopify duurzaamheidsclaims scanner nederland",
        intentType: "Workflow Pain",
        monthlySearchVolume: 540,
        seoDifficulty: 14,
        estimatedTimeToTop3: "1 mo",
        googleAdsCpc: "€2.40",
        appStoreSearchCpc: "€1.70",
        monthlySeoRankingCost: "€160 / mo",
        totalCostToReachTop3: "€160 total (1 mo)",
        paid200ClickValidationCost: "€480",
        howToRankPlaybook:
          "Dedicated Shopify & WooCommerce integration landing page with 60-second bulk catalog CSV/API scan demo.",
        requiredBacklinksAndAuthority: "3–4 Shopify NL partner & app directory listings",
      },
    ],
  },
  "nl-recurring-subscription-cancellation-watchdog": {
    currencySymbol: "€",
    targetMonthlyArpu: "€14 / mo",
    estimated24MonthLtv: "€252",
    paidSearchCac: "€38",
    organicCommunityCac: "€9",
    blendedCac: "€21",
    ltvToCacRatio: 12.0,
    passesGate3UnitEconomics: true,
    totalKeywordSeoMonthlyCost: "€380 / mo",
    gate2PaidTestSprintCost: "€310 (200 high-intent clicks)",
    recommendedMonthlyMarketingBudget: "€960 / mo",
    seoExecutionBlueprint: [
      "1. Programmatic Vendor Notice-Period Directory: Publish 200+ pages for '[Vendor Name] Zakelijk Abonnement Opzegtermijn & Wet Van Dam Brief'.",
      "2. Free SEPA Renewal Deadline Calculator: Users enter contract start date + renewal terms to verify if tacit renewal is voidable.",
      "3. Klacht.nl & Radar Consumer Rights Guides: Embed free verifiable termination notice templates.",
    ],
    mobileAppInstallEconomics: {
      iosCpi: "€1.60 / install",
      iosCostPerTap: "€1.05 / tap (65% tap-to-install CVR)",
      androidCpi: "€0.95 / install",
      androidCostPerClick: "€0.64 / click (67% click-to-install CVR)",
      blendedAsoPlusPaidCpi: "€0.60 / install",
      costPerTrialStart: "€3.10 / free trial",
      costPerPaidMobileSubscriber: "€10.50 / paid subscriber",
      budgetFor1000PaidInstalls: "€1,275 (500 iOS + 500 Android paid installs)",
      budgetFor1000BlendedInstalls: "€600 (with programmatic SEO & ASO)",
      asoTitleAndSubtitleKeywords: "Title: 'OpzegRadar: SEPA & Contract' • Subtitle: '45-Dagen Alert & Wet Van Dam'",
      asoRankingPlaybook:
        "Target 'abonnement opzeggen', 'incasso blokkeren', and 'opzegtermijn' in `/nl/` Finance category. Highlight 45-day proactive renewal radar vs. Dyme's reactive letter fees.",
    },
    channelBudgetSplit: [
      {
        channel: "Apple Search Ads & Google Play Ads (Opzeggen / SEPA)",
        sharePct: 45,
        monthlySpend: "€430 / mo",
        expectedYield: "~335 mobile app installs -> 30 paid subscribers",
      },
      {
        channel: "Programmatic SEO per Vendor Cancellation Notice Rule",
        sharePct: 40,
        monthlySpend: "€380 / mo",
        expectedYield: "Long-tail Wet Van Dam cancellation templates",
      },
      {
        channel: "Klacht.nl & Radar Consumer Thread Distribution",
        sharePct: 15,
        monthlySpend: "€150 / mo",
        expectedYield: "High-intent organic visitors hit by tacit renewals",
      },
    ],
    keywords: [
      {
        keyword: "stilzwijgende verlenging zakelijk abonnement opzeggen",
        intentType: "Regulatory Forcing",
        monthlySearchVolume: 2100,
        seoDifficulty: 25,
        estimatedTimeToTop3: "2 – 3 mos",
        googleAdsCpc: "€1.55",
        appStoreSearchCpc: "€1.05",
        monthlySeoRankingCost: "€135 / mo",
        totalCostToReachTop3: "€335 total (2.5 mos)",
        paid200ClickValidationCost: "€310",
        howToRankPlaybook:
          "Interactive Wet Van Dam vs. B2B notice-period checker + legally timestamped digital termination dispatch tool.",
        requiredBacklinksAndAuthority: "6–8 consumer-rights & MKB office management links",
      },
      {
        keyword: "sepa automatische incasso opzegtermijn alert app",
        intentType: "Workflow Pain",
        monthlySearchVolume: 1350,
        seoDifficulty: 22,
        estimatedTimeToTop3: "2 mos",
        googleAdsCpc: "€1.45",
        appStoreSearchCpc: "€0.95",
        monthlySeoRankingCost: "€125 / mo",
        totalCostToReachTop3: "€250 total (2 mos)",
        paid200ClickValidationCost: "€290",
        howToRankPlaybook:
          "Landing page demonstrating PSD2 SEPA direct-debit pattern detection and 45-day advance renewal push notifications.",
        requiredBacklinksAndAuthority: "4–6 fintech & personal finance NL blog links",
      },
      {
        keyword: "dyme opzeggen alternatief zakelijk mkb",
        intentType: "Competitor Alternative",
        monthlySearchVolume: 840,
        seoDifficulty: 24,
        estimatedTimeToTop3: "2 mos",
        googleAdsCpc: "€1.65",
        appStoreSearchCpc: "€1.15",
        monthlySeoRankingCost: "€120 / mo",
        totalCostToReachTop3: "€240 total (2 mos)",
        paid200ClickValidationCost: "€330",
        howToRankPlaybook:
          "Comparison matrix showing unlimited B2B + consumer contract renewal alerts without per-letter upsell fees.",
        requiredBacklinksAndAuthority: "5–6 app review & AlternativeTo citations",
      },
    ],
  },
};

export function getMarketCostBenchmark(countryCode: string): MarketCostBenchmark {
  const code = countryCode.trim().toUpperCase();
  if (MARKET_COST_BENCHMARKS[code]) {
    return MARKET_COST_BENCHMARKS[code];
  }
  const dyn = resolveDynamicCountryPack(code);
  return {
    countryCode: dyn.code,
    countryName: dyn.name,
    currency: dyn.currency,
    currencySymbol: "$",
    avgSearchCpc: "$1.20 – $2.40",
    avgB2bSocialCpm: "$11.50",
    avgAppStoreCpa: "$2.60",
    avgIosCpi: "$1.60 / install",
    avgAndroidCpi: "$0.95 / install",
    costPer1000MobileInstalls: "$1,275 (Paid) • $640 (Blended w/ ASO)",
    localizationAndComplianceSetupCost: `$450 (${dyn.name} local tax & privacy compliance copy)`,
    minGate2ValidationSprintCost: "$240 – $380",
    recommendedMonthlyLaunchBudget: "$950 / month",
    marketCompetitivenessIndex: `Dynamic runtime market (${dyn.name}) with localized ${dyn.language} advantage`,
    localPaymentAndTrustRequirements: `Local currency pricing (${dyn.currency}), national tax/privacy disclosures for ${dyn.name}`,
  };
}

export const CURRENCY_EUR_MULT: Record<string, number> = {
  EUR: 1,
  USD: 1.1,
  GBP: 0.85,
  CAD: 1.5,
  AUD: 1.65,
  NZD: 1.8,
  CHF: 0.95,
  SEK: 11.4,
  NOK: 11.8,
  DKK: 7.45,
  SGD: 1.45,
  JPY: 165,
  AED: 4.0,
  PLN: 4.3,
  KRW: 1480,
  INR: 90,
  BRL: 6.1,
  MXN: 21.5,
  SAR: 4.05,
  ZAR: 19.5,
};

export function getProductMarketingEconomics(options: {
  themeSlug: string;
  problemTitle: string;
  countryCode: string;
  rank: number;
}): ProductMarketingEconomics {
  if (THEME_ECONOMICS_MAP[options.themeSlug]) {
    return THEME_ECONOMICS_MAP[options.themeSlug];
  }

  const market = getMarketCostBenchmark(options.countryCode);
  const sym = market.currencySymbol;
  const mult = CURRENCY_EUR_MULT[market.currency] ?? 1;

  const fmt = (eurAmount: number) => `${sym}${Math.round(eurAmount * mult).toLocaleString()}`;
  const fmtDec = (eurAmount: number) => `${sym}${(eurAmount * mult).toFixed(2)}`;

  const baseArpu = Math.max(19, 39 - options.rank * 4);
  const ltv = baseArpu * 18;
  const paidCac = Math.round(baseArpu * 2.1);
  const organicCac = Math.round(baseArpu * 0.45);
  const blendedCac = Math.round(paidCac * 0.4 + organicCac * 0.6);
  const ratio = Math.round((ltv / Math.max(1, blendedCac)) * 10) / 10;

  const cleanTopic = options.themeSlug
    .replace(/^[a-z]{2}-/, "")
    .split("-")
    .slice(0, 3)
    .join(" ");

  const cpc1 = 1.65 + options.rank * 0.15;
  const cpc2 = 1.45 + options.rank * 0.12;
  const cpc3 = 1.85 + options.rank * 0.15;

  const iosCpiVal = 1.55 + options.rank * 0.1;
  const androidCpiVal = 0.98 + options.rank * 0.08;
  const blendedCpiVal = (iosCpiVal + androidCpiVal) * 0.3;

  return {
    currencySymbol: sym,
    targetMonthlyArpu: `${fmt(baseArpu)} / mo`,
    estimated24MonthLtv: fmt(ltv),
    paidSearchCac: fmt(paidCac),
    organicCommunityCac: fmt(organicCac),
    blendedCac: fmt(blendedCac),
    ltvToCacRatio: ratio,
    passesGate3UnitEconomics: ratio >= 4.0,
    totalKeywordSeoMonthlyCost: `${fmt(410)} / mo`,
    gate2PaidTestSprintCost: `${fmt(Math.round(cpc1 * 200))} (200 high-intent clicks)`,
    recommendedMonthlyMarketingBudget: `${fmt(1150)} / mo`,
    seoExecutionBlueprint: [
      `1. Free Interactive Calculator Asset: Launch a public 5-question '${cleanTopic} Risk & Compliance Calculator' with SoftwareApplication JSON-LD schema.`,
      `2. Programmatic Long-Tail Pages: Publish 15–25 localized ${market.countryName} workflow templates targeting low-difficulty statutory and workaround queries.`,
      `3. Regional Authority & Forum Citations: Acquire 5–8 local .${options.countryCode.toLowerCase()} domain backlinks and seed practitioner subreddit/forum threads.`,
    ],
    mobileAppInstallEconomics: {
      iosCpi: `${fmtDec(iosCpiVal)} / install`,
      iosCostPerTap: `${fmtDec(iosCpiVal * 0.62)} / tap (~62% tap-to-install CVR)`,
      androidCpi: `${fmtDec(androidCpiVal)} / install`,
      androidCostPerClick: `${fmtDec(androidCpiVal * 0.65)} / click (~65% click-to-install CVR)`,
      blendedAsoPlusPaidCpi: `${fmtDec(blendedCpiVal)} / install`,
      costPerTrialStart: `${fmtDec(iosCpiVal * 2.4)} / free trial`,
      costPerPaidMobileSubscriber: `${fmtDec(iosCpiVal * 7.5)} / paid subscriber`,
      budgetFor1000PaidInstalls: `${fmt(Math.round((iosCpiVal * 500 + androidCpiVal * 500)))} (500 iOS + 500 Android)`,
      budgetFor1000BlendedInstalls: `${fmt(Math.round(blendedCpiVal * 1000))} (50% ASO organic uplift)`,
      asoTitleAndSubtitleKeywords: `Title: '${cleanTopic.toUpperCase()} Audit ${options.countryCode}' • Subtitle: 'Automated Compliance & Alerts'`,
      asoRankingPlaybook: `Optimize App Store (/${options.countryCode.toLowerCase()}/) and Google Play metadata with exact native '${cleanTopic}' keywords in the 30-char title and drive 20+ verified early-adopter reviews from community beta testers to hit Top-5 category rank within 30 days.`,
    },
    channelBudgetSplit: [
      {
        channel: "Google & App Store Search Ads (High-Intent Buyer Queries)",
        sharePct: 46,
        monthlySpend: `${fmt(530)} / mo`,
        expectedYield: "~270 targeted clicks / 190 app installs -> 20+ pilot conversions",
      },
      {
        channel: "Programmatic SEO & Interactive Diagnostic Calculator Ranking",
        sharePct: 36,
        monthlySpend: `${fmt(410)} / mo`,
        expectedYield: "Top-3 organic rank on 3 compliance keywords in 60–90 days",
      },
      {
        channel: "Native Forum, Subreddit & Practitioner Partner Seeding",
        sharePct: 18,
        monthlySpend: `${fmt(210)} / mo`,
        expectedYield: "12–18 low-CAC community discovery signups/mo",
      },
    ],
    keywords: [
      {
        keyword: `${cleanTopic} compliance audit tool ${options.countryCode.toLowerCase()}`,
        intentType: "Regulatory Forcing",
        monthlySearchVolume: Math.max(650, 2600 - options.rank * 280),
        seoDifficulty: 19 + options.rank * 2,
        estimatedTimeToTop3: "1.5 – 2.5 mos",
        googleAdsCpc: fmtDec(cpc1),
        appStoreSearchCpc: fmtDec(cpc1 * 0.68),
        monthlySeoRankingCost: `${fmt(145)} / mo`,
        totalCostToReachTop3: `${fmt(290)} total (2 mos)`,
        paid200ClickValidationCost: fmt(Math.round(cpc1 * 200)),
        howToRankPlaybook: `Build an interactive ${market.countryName} statutory penalty calculator + 1-click sample audit export above the fold.`,
        requiredBacklinksAndAuthority: `5–7 local .${options.countryCode.toLowerCase()} practitioner & directory backlinks`,
      },
      {
        keyword: `${cleanTopic} spreadsheet automation calculator`,
        intentType: "Workflow Pain",
        monthlySearchVolume: Math.max(480, 1850 - options.rank * 190),
        seoDifficulty: 16 + options.rank * 2,
        estimatedTimeToTop3: "1 – 2 mos",
        googleAdsCpc: fmtDec(cpc2),
        appStoreSearchCpc: fmtDec(cpc2 * 0.68),
        monthlySeoRankingCost: `${fmt(135)} / mo`,
        totalCostToReachTop3: `${fmt(205)} total (1.5 mos)`,
        paid200ClickValidationCost: fmt(Math.round(cpc2 * 200)),
        howToRankPlaybook:
          "Publish downloadable CSV/Excel migration checklist + interactive time-saved diagnostic widget.",
        requiredBacklinksAndAuthority: "3–5 community forum & niche blog links",
      },
      {
        keyword: `best ${cleanTopic} software alternative ${options.countryCode.toLowerCase()}`,
        intentType: "Competitor Alternative",
        monthlySearchVolume: Math.max(320, 1100 - options.rank * 120),
        seoDifficulty: 23 + options.rank * 2,
        estimatedTimeToTop3: "2 – 3 mos",
        googleAdsCpc: fmtDec(cpc3),
        appStoreSearchCpc: fmtDec(cpc3 * 0.68),
        monthlySeoRankingCost: `${fmt(130)} / mo`,
        totalCostToReachTop3: `${fmt(325)} total (2.5 mos)`,
        paid200ClickValidationCost: fmt(Math.round(cpc3 * 200)),
        howToRankPlaybook:
          "Side-by-side feature & pricing comparison table highlighting regional compliance gaps in legacy ERP/mobile apps.",
        requiredBacklinksAndAuthority: "6–8 review portal & AlternativeTo citations",
      },
    ],
  };
}
