import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ALL_COUNTRY_LIST, COUNTRY_PACK_SEEDS } from "@/db/seedCountryPacks";
import { getMarketCostBenchmark } from "@/lib/engine/marketingEconomics";
import {
  buildHreflangAlternates,
  COUNTRY_SEO_PROFILES,
  getSiteUrl,
  SHORT_CODE_TO_SEO_SLUG,
} from "@/lib/seo/siteConfig";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";

export function generateStaticParams() {
  return Object.keys(COUNTRY_SEO_PROFILES).map((country) => ({ country }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ country: string }>;
}): Promise<Metadata> {
  const { country } = await params;
  const key = country.toLowerCase();
  const canonicalSlug = SHORT_CODE_TO_SEO_SLUG[key] ?? key;
  const profile = COUNTRY_SEO_PROFILES[canonicalSlug];

  if (!profile) {
    return { title: "Market Not Found" };
  }
  const siteUrl = getSiteUrl();

  return {
    title: profile.title,
    description: profile.description,
    keywords: profile.keywords,
    alternates: {
      canonical: `${siteUrl}/markets/${profile.slug}`,
      languages: buildHreflangAlternates(`/markets/${profile.slug}`),
    },
    openGraph: {
      title: profile.title,
      description: profile.description,
      url: `${siteUrl}/markets/${profile.slug}`,
      type: "article",
    },
  };
}

export default async function CountryMarketSeoPage({
  params,
}: {
  params: Promise<{ country: string }>;
}) {
  const { country } = await params;
  const key = country.toLowerCase();

  // 301 Permanent Redirect from short codes (/markets/nl -> /markets/netherlands-saas-market-validation)
  if (SHORT_CODE_TO_SEO_SLUG[key]) {
    permanentRedirect(`/markets/${SHORT_CODE_TO_SEO_SLUG[key]}`);
  }

  const profile = COUNTRY_SEO_PROFILES[key];
  if (!profile) {
    notFound();
  }

  const pack = COUNTRY_PACK_SEEDS[profile.code];
  const benchmark = getMarketCostBenchmark(profile.code);
  const siteUrl = getSiteUrl();

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${siteUrl}/` },
          {
            "@type": "ListItem",
            position: 2,
            name: `${pack.name} (${pack.code}) SaaS Market Validation`,
            item: `${siteUrl}/markets/${profile.slug}`,
          },
        ],
      },
      {
        "@type": "Dataset",
        name: `${pack.name} (${pack.code}) SaaS & Mobile App Acquisition Cost Benchmark`,
        description: profile.description,
        url: `${siteUrl}/markets/${profile.slug}`,
        spatialCoverage: pack.name,
        keywords: profile.keywords,
      },
      {
        "@type": "FAQPage",
        mainEntity: profile.faqs.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: {
            "@type": "Answer",
            text: f.a,
          },
        })),
      },
    ],
  };

  return (
    <div className="space-y-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <Link
              href="/"
              className="inline-flex min-h-[36px] items-center gap-1 font-semibold text-blue-700 hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Workspace</span>
            </Link>
            <span aria-hidden="true">/</span>
            <Link href="/markets" className="font-medium text-slate-700 hover:text-blue-700 hover:underline">
              Markets ({ALL_COUNTRY_LIST.length})
            </Link>
            <span aria-hidden="true">/</span>
            <span className="font-mono font-semibold text-slate-800">{pack.code}</span>
          </div>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">
            {profile.h1}
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-slate-600">{profile.description}</p>
        </div>

        <Link
          href={`/?country=${pack.code}`}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white shadow-2xs transition hover:bg-slate-800"
        >
          <span>Run Live {pack.code} Scan</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {/* Market Cost & Mobile CPI Grid */}
      <section aria-labelledby="market-costs-heading" className="space-y-3">
        <h2 id="market-costs-heading" className="text-sm font-semibold text-slate-900">
          {pack.name} ({pack.currency}) Acquisition &amp; Mobile App Install Costs
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-600">Google Search CPC</div>
            <div className="mt-1 font-mono text-base font-bold text-slate-900">
              {benchmark.avgSearchCpc}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-600">iOS CPI (ASA)</div>
            <div className="mt-1 font-mono text-base font-bold text-slate-900">
              {benchmark.avgIosCpi}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-600">Android CPI</div>
            <div className="mt-1 font-mono text-base font-bold text-slate-900">
              {benchmark.avgAndroidCpi}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-600">B2B Social CPM</div>
            <div className="mt-1 font-mono text-base font-bold text-slate-900">
              {benchmark.avgB2bSocialCpm}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-600">Gate 2 Test Sprint</div>
            <div className="mt-1 font-mono text-base font-bold text-emerald-700">
              {benchmark.minGate2ValidationSprintCost}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-600">Monthly Launch</div>
            <div className="mt-1 font-mono text-base font-bold text-slate-900">
              {benchmark.recommendedMonthlyLaunchBudget}
            </div>
          </div>
        </div>
      </section>

      {/* Harvester Source Registry + Native Queries */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-sm font-semibold text-slate-900">
            Dynamic Live {pack.name} Discovery Channels (Class A–D · Zero Pre-Loaded URLs)
          </h2>
          <div className="mt-4 space-y-3 text-xs">
            <div>
              <div className="font-semibold text-slate-800">
                Class A · Live User Problems, Tech Forums &amp; Free App Stores
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {[
                  `play.google.com/store/search?gl=${pack.gl}&hl=${pack.hl}`,
                  `itunes.apple.com/${pack.appStoreCountryCode}/rss`,
                  "search.f-droid.org",
                  `PullPush Reddit (${pack.name})`,
                  "StackExchange (SO / Android / Apple)",
                  "Hacker News & GitHub Issues",
                ].map((d) => (
                  <span
                    key={d}
                    className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-800"
                  >
                    {d}
                  </span>
                ))}
              </div>
            </div>
            <div>
              <div className="font-semibold text-slate-800">
                Class B &amp; C · Dynamic Regulators &amp; Government Macro Stats
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {[
                  `Geo-Locked Regulatory Feed (gl=${pack.gl}&hl=${pack.hl})`,
                  `api.worldbank.org/v2/country/${pack.iso2}`,
                  `${pack.hl}.wikipedia.org/w/api.php`,
                ].map((d) => (
                  <span
                    key={d}
                    className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-800"
                  >
                    {d}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-sm font-semibold text-slate-900">
            High-Intent Native Search Queries ({pack.language})
          </h2>
          <ul className="mt-3 space-y-2 text-xs">
            {pack.nativePainQueries.map((q) => (
              <li
                key={q}
                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-slate-800"
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
                <span>{q}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* SEO Keyword Naming Convention & AI / Agentic Search (GEO) Targets */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-sm font-semibold text-slate-900">
          SEO Keyword Naming Convention &amp; AI Search (GEO) Queries
        </h2>
        <div className="mt-3 grid gap-4 text-xs sm:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <div className="font-semibold text-slate-900">
              Canonical URL Slug &amp; Search Keywords
            </div>
            <div className="mt-1.5 font-mono text-[11px] text-blue-700">
              /markets/{profile.slug}
            </div>
            <ul className="mt-2 space-y-1 text-slate-700">
              {profile.keywords.map((kw) => (
                <li key={kw} className="font-mono text-[11px]">
                  • {kw}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <div className="font-semibold text-slate-900">
              AI &amp; Agentic Search Prompts Targeted
            </div>
            <ul className="mt-2 space-y-1.5 text-slate-700">
              {profile.aiSearchPrompts.map((prompt) => (
                <li key={prompt}>• &ldquo;{prompt}&rdquo;</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Structured FAQ Section */}
      <section aria-labelledby="faq-heading" className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 id="faq-heading" className="text-sm font-semibold text-slate-900">
          {pack.name} Market Intelligence FAQ
        </h2>
        <div className="mt-4 divide-y divide-slate-100">
          {profile.faqs.map((faq) => (
            <div key={faq.q} className="py-3.5 first:pt-0 last:pb-0">
              <h3 className="text-xs font-semibold text-slate-900">{faq.q}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">{faq.a}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
