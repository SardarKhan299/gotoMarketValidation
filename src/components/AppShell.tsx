"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Languages } from "lucide-react";
import { SUPPORTED_MARKETS_COUNT } from "@/lib/capabilities/constants";
import { LanguageProvider, useI18n } from "@/lib/i18n/LanguageContext";
import { LANGUAGE_OPTIONS, type SupportedLang } from "@/lib/i18n/translations";
import { AnalyticsTracker } from "@/components/AnalyticsTracker";
import { TermHelpPill } from "@/components/ui/StateViews";

function AppShellInner({ children }: { children: React.ReactNode }) {
  const { lang, setLang, t } = useI18n();
  const pathname = usePathname() || "/";
  const isWorkspaceActive = pathname === "/" || pathname.startsWith("/results");
  const isMarketsActive = pathname.startsWith("/markets");

  return (
    <>
      <AnalyticsTracker />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-slate-900 focus:px-4 focus:py-2.5 focus:text-xs focus:font-semibold focus:text-white"
      >
        {t.skipToContent}
      </a>

      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 sm:gap-4">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center gap-2.5 rounded-lg px-1"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 font-mono text-xs font-bold text-white">
                GV
              </div>
              <span className="hidden text-sm font-semibold tracking-tight text-slate-900 sm:inline">
                {t.appTitle}
              </span>
            </Link>
            <span className="hidden h-4 w-px bg-slate-200 sm:inline-block" aria-hidden="true" />
            <nav aria-label="Primary" className="flex items-center gap-1">
              <Link
                href="/"
                aria-current={isWorkspaceActive ? "page" : undefined}
                className={`inline-flex min-h-[44px] items-center rounded-lg px-3 text-xs font-semibold transition-colors ${
                  isWorkspaceActive
                    ? "bg-slate-100 text-slate-900"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                {t.workspaces}
              </Link>
              <Link
                href="/markets"
                aria-current={isMarketsActive ? "page" : undefined}
                className={`inline-flex min-h-[44px] items-center rounded-lg px-3 text-xs font-semibold transition-colors ${
                  isMarketsActive
                    ? "bg-slate-100 text-slate-900"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                Market Intelligence ({SUPPORTED_MARKETS_COUNT})
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <div className="hidden items-center gap-1.5 lg:inline-flex">
              <TermHelpPill
                term="Cloudflare D1"
                explanation="Cloudflare D1 serverless SQLite storage: persists workspace scans, durable research jobs, and validation leads."
              />
              <TermHelpPill
                term="PII Redacted"
                explanation="Deterministic text scrubber masks email addresses, IBANs, phone numbers, and @handles before saving excerpts. Does not constitute legal GDPR certification."
              />
            </div>

            <div className="flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 transition hover:bg-slate-50 focus-within:border-blue-700 focus-within:ring-2 focus-within:ring-blue-700/20">
              <label htmlFor="ui-language-select" className="sr-only">
                {t.languageLabel}
              </label>
              <Languages
                className="h-4 w-4 shrink-0 text-slate-600"
                aria-hidden="true"
              />
              <select
                id="ui-language-select"
                aria-label={t.languageLabel}
                value={lang}
                onChange={(e) => setLang(e.target.value as SupportedLang)}
                className="cursor-pointer bg-transparent py-2 text-xs font-semibold text-slate-800 focus:outline-none"
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.nativeName} ({opt.code.toUpperCase()})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {children}
      </main>

      <footer className="mt-12 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 px-4 py-6 text-xs text-slate-600 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-slate-800">{t.appTitle}</span>
            <span className="text-slate-400" aria-hidden="true">·</span>
            <Link href="/markets" className="font-medium text-blue-700 hover:underline">
              {SUPPORTED_MARKETS_COUNT} Tier-1 to Tier-4 Markets
            </Link>
            <span className="text-slate-400" aria-hidden="true">·</span>
            <Link
              href="/markets/netherlands-saas-market-validation"
              className="hover:text-blue-700 hover:underline"
            >
              NL
            </Link>
            <Link
              href="/markets/germany-saas-market-validation"
              className="hover:text-blue-700 hover:underline"
            >
              DE
            </Link>
            <Link
              href="/markets/uk-saas-market-validation"
              className="hover:text-blue-700 hover:underline"
            >
              UK
            </Link>
            <Link
              href="/markets/us-saas-market-validation"
              className="hover:text-blue-700 hover:underline"
            >
              US
            </Link>
            <Link
              href="/markets/uae-saas-market-validation"
              className="hover:text-blue-700 hover:underline"
            >
              AE
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-mono text-[11px]">
            <Link href="/privacy" className="hover:text-blue-700 hover:underline">
              Privacy (GDPR)
            </Link>
            <Link href="/terms" className="hover:text-blue-700 hover:underline">
              Terms
            </Link>
            <a href="/llms.txt" className="hover:text-blue-700 hover:underline">
              llms.txt
            </a>
            <a href="/api/openapi.json" className="hover:text-blue-700 hover:underline">
              openapi.json
            </a>
            <a href="/sitemap.xml" className="hover:text-blue-700 hover:underline">
              sitemap.xml
            </a>
            <a href="/robots.txt" className="hover:text-blue-700 hover:underline">
              robots.txt
            </a>
          </div>
        </div>
      </footer>
    </>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <LanguageProvider>
      <AppShellInner>{children}</AppShellInner>
    </LanguageProvider>
  );
}
