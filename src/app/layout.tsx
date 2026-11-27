import type { Metadata } from "next";
import { AppShell } from "@/components/AppShell";
import {
  buildHreflangAlternates,
  CORE_SEO_KEYWORDS,
  getSiteUrl,
} from "@/lib/seo/siteConfig";
import "./globals.css";

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "GTM Validation Engine — Country Market Intelligence & Cost Calculator",
    template: "%s | GTM Validation Engine",
  },
  description:
    "Discover live country-locked SaaS & mobile app problems across 50 Tier-1 to Tier-4 markets, score with a deterministic 0–100 Kill-Switch Engine, and model SEO keyword costs, mobile CPI planning benchmarks, and Gate 2 validation pages.",
  keywords: CORE_SEO_KEYWORDS,
  authors: [{ name: "GTM Validation Engine" }],
  creator: "GTM Validation Engine",
  publisher: "GTM Validation Engine",
  alternates: {
    canonical: siteUrl,
    languages: buildHreflangAlternates("/"),
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteUrl,
    siteName: "GTM Validation Engine",
    title: "GTM Validation Engine — Country Market Intelligence & Cost Calculator",
    description:
      "Country-locked opportunity discovery, 0–100 Kill-Switch scoring, SEO keyword ranking costs, and mobile app CPI planning benchmarks across 50 Tier-1 to Tier-4 markets.",
  },
  twitter: {
    card: "summary_large_image",
    title: "GTM Validation Engine — Country Market Intelligence",
    description:
      "Live country-locked product problems across 50 markets, deterministic 0–100 scoring, SEO keyword ranking costs, and mobile app CPI planning benchmarks.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
      "max-video-preview": -1,
    },
  },
};

const ROOT_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      name: "GTM Validation Engine",
      url: siteUrl,
      logo: `${siteUrl}/icon`,
    },
    {
      "@type": "WebSite",
      name: "GTM Validation Engine",
      url: siteUrl,
      inLanguage: [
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
      ],
    },
    {
      "@type": "SoftwareApplication",
      name: "GTM Validation Engine",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web, iOS, Android",
      url: siteUrl,
      description:
        "Country-first market intelligence SaaS that harvests live public product problems across 50 markets, scores them deterministically (0–100), estimates SEO keyword ranking costs and mobile CPI benchmarks, and deploys Gate 2 validation pages.",
      offers: {
        "@type": "AggregateOffer",
        priceCurrency: "EUR",
        lowPrice: "49",
        highPrice: "299",
      },
      featureList: [
        "Live Public Country-Locked Problem Harvester across 50 Tier-1 to Tier-4 Markets",
        "Deterministic 0-100 Kill-Switch Opportunity Scorer",
        "SEO Keyword Difficulty, CPC & Top-3 Ranking Cost Calculator",
        "iOS & Android Mobile App CPI and 1,000-Install Budget Engine",
        "Alex Cowan 4-Pillar Pitch Kit & Gate 2 Hosted Validation Pages",
        "24-Language Multilingual UI with RTL Support",
      ],
    },
    {
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "How does the GTM Validation Engine score product opportunities?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "It uses a deterministic 0–100 formula: (Pain*5) + (WTP*4) + (Frequency*3) + (Whitespace*3) + (Organic*3) + (Urgency*2), with automatic Kill-Switch caps at 49 (No-Go) if organic distribution is 1 or unauthorized legal/tax liability is triggered.",
          },
        },
        {
          "@type": "Question",
          name: "Does GTM Validation Engine calculate SEO ranking costs and mobile app install (CPI) budgets?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Yes. Every scan models country-level Search CPC, iOS App Store CPI, Android Google Play CPI, 1,000-install budgets, target SEO keywords with Top-3 ranking playbooks, and Blended CAC / LTV:CAC ratios.",
          },
        },
      ],
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased selection:bg-blue-700 selection:text-white">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(ROOT_JSON_LD) }}
        />
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
