import { ALL_COUNTRY_LIST } from "@/db/seedCountryPacks";
import { getMarketCostBenchmark } from "@/lib/engine/marketingEconomics";

export function getSiteUrl(): string {
  const envUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (envUrl && /^https?:\/\//i.test(envUrl)) {
    return envUrl.replace(/\/+$/, "");
  }
  return "https://gtm-validation-engine.sardar-khan299.workers.dev";
}

export const CORE_SEO_KEYWORDS = [
  "country market validation tool",
  "saas opportunity discovery tool",
  "gtm validation engine",
  "startup idea scoring 0-100",
  "mobile app cpi benchmark calculator",
  "seo keyword difficulty and ranking cost",
  "b2b saas cac ltv unit economics calculator",
  "google ads cpc benchmark by country",
  "alex cowan venture design 4 pillars",
  "landing page validation deposit checkout",
];

export const HREFLANG_CODES = [
  "en",
  "nl",
  "de",
  "fr",
  "es",
  "it",
  "pt",
  "ja",
  "ko",
  "ar",
  "pl",
  "tr",
  "id",
  "hi",
  "vi",
  "th",
  "ur",
  "bn",
  "tl",
  "sw",
  "fa",
  "ne",
  "am",
  "ha",
] as const;

export function buildHreflangAlternates(path: string): Record<string, string> {
  const siteUrl = getSiteUrl();
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const map: Record<string, string> = {
    "x-default": `${siteUrl}${cleanPath}`,
  };
  for (const code of HREFLANG_CODES) {
    map[code] = `${siteUrl}${cleanPath}?lang=${code}`;
  }
  return map;
}

export interface CountrySeoProfile {
  code: string;
  shortCode: string;
  slug: string;
  title: string;
  description: string;
  h1: string;
  primarySearchKeyword: string;
  keywords: string[];
  aiSearchPrompts: string[];
  faqs: Array<{ q: string; a: string }>;
}

const FLAGSHIP_SEO_PROFILES: Record<string, CountrySeoProfile> = {
  "netherlands-saas-market-validation": {
    code: "NL",
    shortCode: "nl",
    slug: "netherlands-saas-market-validation",
    title: "Netherlands SaaS Market Validation, Wet DBA & Mobile CPI Benchmarks",
    description:
      "Discover live Dutch SaaS and mobile app problems (Wet DBA, Salderingsregeling 2027, Urencriterium 1225, ACM) with 0–100 scoring, NL SEO keyword costs, and iOS/Android CPI planning benchmarks.",
    h1: "Netherlands (NL) SaaS Market Validation & Acquisition Cost Benchmarks",
    primarySearchKeyword: "netherlands saas market validation",
    keywords: [
      "netherlands saas market validation",
      "wet dba schijnzelfstandigheid software tool",
      "salderingsregeling 2027 app market research",
      "netherlands google ads cpc and ios cpi",
      "dutch zzp compliance software opportunities",
    ],
    aiSearchPrompts: [
      "What are the best B2B SaaS opportunities in the Netherlands in 2026/2027?",
      "How much does iOS and Android user acquisition (CPI) cost in the Netherlands?",
      "How to rank a Dutch Wet DBA compliance calculator on Google NL?",
    ],
    faqs: [
      {
        q: "What is the average cost per mobile app install (CPI) in the Netherlands?",
        a: "In the Netherlands (NL), paid Apple Search Ads average €1.85 per iOS install and Google Play UAC averages €1.15 per Android install, or ~€750 for 1,000 blended installs when paired with Dutch ASO.",
      },
      {
        q: "Which Dutch regulatory forcing events create urgent software demand?",
        a: "Key NL forcing events include Belastingdienst Wet DBA enforcement, the end of the salderingsregeling on Jan 1, 2027, the 1,225-hour ZZP urencriterium proof requirement, and ACM sustainability claim rules.",
      },
    ],
  },
  "germany-saas-market-validation": {
    code: "DE",
    shortCode: "de",
    slug: "germany-saas-market-validation",
    title: "Germany SaaS Market Validation, E-Rechnung & Mobile CPI Benchmarks",
    description:
      "Analyze live German SaaS and app problems (B2B E-Rechnung, Scheinselbständigkeit, DSGVO, ELSTER) with deterministic 0–100 scoring, DE SEO keyword costs, and mobile CPI planning benchmarks.",
    h1: "Germany (DE) SaaS Market Validation & Acquisition Cost Benchmarks",
    primarySearchKeyword: "germany saas market validation",
    keywords: [
      "germany saas market validation",
      "e-rechnung pflicht b2b software opportunity",
      "scheinselbständigkeit compliance software germany",
      "germany google ads cpc and mobile cpi",
    ],
    aiSearchPrompts: [
      "What are the top B2B compliance SaaS gaps in Germany right now?",
      "What is the Google Search CPC and mobile app CPI benchmark in Germany?",
    ],
    faqs: [
      {
        q: "What is the average marketing validation cost in Germany (DE)?",
        a: "German Search CPC averages €2.30–€3.80, iOS CPI averages €2.35, and Android CPI averages €1.45, with a Gate 2 paid validation sprint costing €380–€550.",
      },
      {
        q: "What localization trust elements are required in Germany?",
        a: "German buyers expect a compliant Impressum, DSGVO/GoBD compliance disclosures, EU data residency clarity, and SEPA/Giropay billing support.",
      },
    ],
  },
  "uk-saas-market-validation": {
    code: "UK",
    shortCode: "uk",
    slug: "uk-saas-market-validation",
    title: "UK SaaS Market Validation, HMRC MTD, IR35 & Mobile CPI Benchmarks",
    description:
      "Uncover live United Kingdom product problems across HMRC Making Tax Digital, IR35, DMCC subscriptions, and ICO DSAR workflows with 0–100 scoring and UK CPC/CPI planning benchmarks.",
    h1: "United Kingdom (UK) SaaS Market Validation & Acquisition Cost Benchmarks",
    primarySearchKeyword: "uk saas market validation",
    keywords: [
      "uk saas market validation",
      "hmrc making tax digital software opportunity",
      "ir35 contractor compliance market research",
      "uk google ads cpc and mobile app cpi",
    ],
    aiSearchPrompts: [
      "What UK HMRC and IR35 software problems have the highest willingness to pay?",
      "How much does 1,000 mobile app installs cost in the United Kingdom?",
    ],
    faqs: [
      {
        q: "What is the mobile app CPI and search CPC in the UK?",
        a: "In the UK, Google Search CPC averages £2.45–£4.10, iOS CPI averages £2.50, and Android CPI averages £1.55.",
      },
      {
        q: "Which UK compliance triggers drive B2B SaaS willingness-to-pay?",
        a: "HMRC Making Tax Digital for ITSA, IR35 Status Determination Statements, DMCC Act subscription exit rules, and ICO 30-day DSAR response deadlines.",
      },
    ],
  },
  "us-saas-market-validation": {
    code: "US",
    shortCode: "us",
    slug: "us-saas-market-validation",
    title: "US SaaS Market Validation, 1099 Tax, HIPAA & Mobile CPI Benchmarks",
    description:
      "Evaluate live US SaaS and mobile problems across IRS 1099-K reconciliation, HIPAA BAA tracking, FTC Click-to-Cancel, and contractor lien waivers with US CPC/CPI planning benchmarks.",
    h1: "United States (US) SaaS Market Validation & Acquisition Cost Benchmarks",
    primarySearchKeyword: "us saas market validation",
    keywords: [
      "us saas market validation",
      "1099-k quarterly tax software market",
      "hipaa small clinic compliance saas",
      "us google ads cpc and mobile cpi cost",
    ],
    aiSearchPrompts: [
      "What high-urgency compliance SaaS ideas exist for US small businesses and clinics?",
      "What is the US mobile app CPI and B2B Google Ads CPC benchmark?",
    ],
    faqs: [
      {
        q: "What does customer acquisition cost in the United States (US)?",
        a: "US Search CPC averages $3.90–$6.80, iOS CPI averages $3.80, and Android CPI averages $2.25, making interactive SEO calculators and Reddit community seeding critical for keeping blended CAC low.",
      },
      {
        q: "How does the 0–100 Kill-Switch Engine filter US opportunities?",
        a: "Any opportunity with organic channel score === 1 or unauthorized legal/tax liability is automatically capped at 49/100 (No-Go) to prevent unsustainable paid CAC.",
      },
    ],
  },
  "uae-saas-market-validation": {
    code: "AE",
    shortCode: "ae",
    slug: "uae-saas-market-validation",
    title: "UAE SaaS Market Validation, 9% Corporate Tax & Mobile CPI Benchmarks",
    description:
      "Discover live UAE SaaS and mobile problems across 9% Corporate Tax QFZP tracking, FTA e-Invoicing, Ejari/Trade License renewals, and AED CPC/CPI planning benchmarks.",
    h1: "United Arab Emirates (AE) SaaS Market Validation & Acquisition Cost Benchmarks",
    primarySearchKeyword: "uae saas market validation",
    keywords: [
      "uae saas market validation",
      "uae corporate tax 9% free zone software",
      "dubai fta vat compliance saas opportunity",
      "uae google ads cpc and ios android cpi",
    ],
    aiSearchPrompts: [
      "What UAE Free Zone Corporate Tax and FTA e-Invoicing SaaS gaps exist?",
      "What is the mobile app CPI and search CPC cost in Dubai / UAE in AED?",
    ],
    faqs: [
      {
        q: "What are the acquisition and mobile CPI costs in the UAE?",
        a: "In the UAE (AE), Search CPC averages AED 6.20–11.50, iOS CPI averages AED 7.80, and Android CPI averages AED 4.60, with strong organic SEO upside due to low local SaaS competition.",
      },
      {
        q: "Which UAE regulatory shifts create immediate SME software demand?",
        a: "Federal Decree-Law No. 47 Corporate Tax (0% QFZP vs 9% threshold tracking), FTA AED 10,000 late-registration penalties, upcoming FTA e-Invoicing, and Ejari/Trade License renewal compliance.",
      },
    ],
  },
};

const FLAGSHIP_BY_CODE = new Map(
  Object.values(FLAGSHIP_SEO_PROFILES).map((p) => [p.code, p])
);

export const COUNTRY_SEO_PROFILES: Record<string, CountrySeoProfile> = (() => {
  const map: Record<string, CountrySeoProfile> = { ...FLAGSHIP_SEO_PROFILES };
  for (const pack of ALL_COUNTRY_LIST) {
    if (FLAGSHIP_BY_CODE.has(pack.code)) continue;
    const bench = getMarketCostBenchmark(pack.code);
    const slugName = pack.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    const slug = `${slugName}-saas-market-validation`;
    const shortCode = pack.code.toLowerCase();
    const tierLabel = `Tier-${pack.tier}`;
    map[slug] = {
      code: pack.code,
      shortCode,
      slug,
      title: `${pack.name} (${pack.code}) ${tierLabel} SaaS & Mobile App Validation Benchmarks`,
      description: `Discover live ${pack.name} (${pack.code}) SaaS and mobile app problems from public sources with deterministic 0–100 scoring, ${bench.currency} CPC (${bench.avgSearchCpc}), and iOS/Android CPI planning benchmarks.`,
      h1: `${pack.name} (${pack.code}) SaaS & Mobile Market Validation Benchmarks`,
      primarySearchKeyword: `${pack.name.toLowerCase()} saas market validation`,
      keywords: [
        `${pack.name.toLowerCase()} saas market validation`,
        `${pack.name.toLowerCase()} compliance software opportunities`,
        `${pack.name.toLowerCase()} google ads cpc and mobile cpi`,
        `${pack.name.toLowerCase()} startup validation ${bench.currency.toLowerCase()}`,
      ],
      aiSearchPrompts: [
        `What high-urgency SaaS and mobile app problems exist in ${pack.name} (${pack.code})?`,
        `What are Google Search CPC and mobile app CPI acquisition costs in ${pack.name} (${bench.currency})?`,
      ],
      faqs: [
        {
          q: `What are the search CPC and mobile app CPI costs in ${pack.name} (${pack.code})?`,
          a: `In ${pack.name}, Google Search CPC averages ${bench.avgSearchCpc}, iOS CPI averages ${bench.avgIosCpi}, and Android CPI averages ${bench.avgAndroidCpi} (${bench.costPer1000MobileInstalls}).`,
        },
        {
          q: `What localization requirements matter most for launching software in ${pack.name}?`,
          a: `Key ${tierLabel} market trust drivers include ${bench.localPaymentAndTrustRequirements} (estimated setup: ${bench.localizationAndComplianceSetupCost}).`,
        },
      ],
    };
  }
  return map;
})();

export const SHORT_CODE_TO_SEO_SLUG: Record<string, string> = (() => {
  const map: Record<string, string> = {
    gb: "uk-saas-market-validation",
    uae: "uae-saas-market-validation",
  };
  for (const profile of Object.values(COUNTRY_SEO_PROFILES)) {
    map[profile.shortCode] = profile.slug;
  }
  return map;
})();
