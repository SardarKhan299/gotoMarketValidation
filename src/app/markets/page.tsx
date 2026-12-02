import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { ALL_COUNTRY_LIST } from "@/db/seedCountryPacks";
import { MARKET_CAPABILITY_BY_CODE } from "@/lib/capabilities/markets";
import { getSiteUrl } from "@/lib/seo/siteConfig";
import { BenchmarksTable } from "@/components/workspace/BenchmarksTable";
import { cn, flagEmoji } from "@/lib/utils";

export const metadata: Metadata = {
  title: `All ${ALL_COUNTRY_LIST.length} Tier-1 to Tier-4 Markets — Acquisition & Validation Directory`,
  description: `Browse country-specific SaaS & mobile app planning benchmarks, SEO CPC, iOS/Android CPI, and Gate 2 validation sprints across ${ALL_COUNTRY_LIST.length} Tier-1, Tier-2, Tier-3, and Tier-4 markets.`,
  alternates: {
    canonical: `${getSiteUrl()}/markets`,
  },
};

type Tier = 1 | 2 | 3 | 4;

const TIERS: Record<Tier, { title: string; tagline: string; description: string; accent: string; ring: string }> = {
  1: {
    title: "High-ARPU markets",
    tagline: "Highest willingness to pay",
    description: "Developed North American, European, APAC and GCC economies with strong B2B SaaS spend.",
    accent: "bg-blue-50 text-blue-700",
    ring: "hover:border-blue-300",
  },
  2: {
    title: "High-growth emerging",
    tagline: "Digitizing fast, cheaper installs",
    description: "Southern/Eastern Europe, APAC, LATAM and MENA with e-invoicing mandates and lower CPI.",
    accent: "bg-indigo-50 text-indigo-700",
    ring: "hover:border-indigo-300",
  },
  3: {
    title: "Regional SaaS hubs",
    tagline: "Scaling digital economies",
    description: "Southeast Asian, LATAM and Central European markets built on QR payments and fiscal APIs.",
    accent: "bg-amber-50 text-amber-700",
    ring: "hover:border-amber-300",
  },
  4: {
    title: "Frontier mobile-first",
    tagline: "Ultra-low CPI, huge volume",
    description: "South Asia, Africa, MENA and Andean LATAM with strong fintech wedges.",
    accent: "bg-emerald-50 text-emerald-700",
    ring: "hover:border-emerald-300",
  },
};

const TIER_KEYS = [1, 2, 3, 4] as const;

const countriesInTier = (tier: Tier) => ALL_COUNTRY_LIST.filter((c) => c.tier === tier);
const flagFor = (code: string) => {
  const iso2 = MARKET_CAPABILITY_BY_CODE[code]?.iso2;
  return iso2 ? flagEmoji(iso2) : code;
};

function parseTier(raw: string | string[] | undefined): Tier | null {
  const n = Number(Array.isArray(raw) ? raw[0] : raw);
  return n === 1 || n === 2 || n === 3 || n === 4 ? n : null;
}

/* ---------- Step 1: pick a tier ---------- */

function TierPicker() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Which markets do you want to explore?</h1>
        <p className="mt-1 text-sm text-slate-600">
          {ALL_COUNTRY_LIST.length} countries grouped into 4 tiers. Pick one to see its countries and costs.
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        {TIER_KEYS.map((tier) => {
          const meta = TIERS[tier];
          const countries = countriesInTier(tier);
          return (
            <Link
              key={tier}
              href={`/markets?tier=${tier}`}
              className={cn(
                "group flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md",
                meta.ring
              )}
            >
              <div className="flex items-center justify-between">
                <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", meta.accent)}>Tier {tier}</span>
                <span className="text-xs font-medium text-slate-500">{countries.length} countries</span>
              </div>
              <h2 className="mt-4 text-lg font-semibold text-slate-900">{meta.title}</h2>
              <p className="text-sm font-medium text-slate-500">{meta.tagline}</p>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{meta.description}</p>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                <div className="flex -space-x-1 text-xl leading-none" aria-hidden="true">
                  {countries.slice(0, 6).map((c) => (
                    <span key={c.code} className="rounded-full bg-white p-0.5">{flagFor(c.code)}</span>
                  ))}
                  {countries.length > 6 && (
                    <span className="ml-2 self-center text-xs font-medium text-slate-400">+{countries.length - 6}</span>
                  )}
                </div>
                <span className="inline-flex items-center gap-1 text-sm font-semibold text-slate-900">
                  Explore
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Step 2: countries in one tier ---------- */

function TierView({ tier }: { tier: Tier }) {
  const meta = TIERS[tier];
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link href="/markets" className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-900">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            All tiers
          </Link>
          <div className="mt-3 flex items-center gap-2.5">
            <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", meta.accent)}>Tier {tier}</span>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{meta.title}</h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">{meta.description}</p>
        </div>

        <nav aria-label="Switch tier" className="inline-flex self-start rounded-lg bg-slate-100 p-0.5 sm:self-auto">
          {TIER_KEYS.map((t) => (
            <Link
              key={t}
              href={`/markets?tier=${t}`}
              aria-current={t === tier ? "page" : undefined}
              className={cn(
                "inline-flex min-h-[44px] items-center rounded-md px-3 text-xs font-medium transition",
                t === tier ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-900"
              )}
            >
              Tier {t}
            </Link>
          ))}
        </nav>
      </div>

      <BenchmarksTable key={tier} tier={tier} />
    </div>
  );
}

export default async function MarketsDirectoryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const tier = parseTier((await searchParams).tier);
  return tier ? <TierView tier={tier} /> : <TierPicker />;
}
