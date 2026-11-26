import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { ALL_COUNTRY_LIST } from "@/db/seedCountryPacks";
import { COUNTRY_SEO_PROFILES, SHORT_CODE_TO_SEO_SLUG } from "@/lib/seo/siteConfig";

const ROOT = process.cwd();

function readSrc(relPath: string): string {
  return fs.readFileSync(path.resolve(ROOT, relPath), "utf8");
}

function walkTsxFiles(dirRel: string): string[] {
  const absDir = path.resolve(ROOT, dirRel);
  const results: string[] = [];
  for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
    const rel = path.join(dirRel, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkTsxFiles(rel));
    } else if (entry.name.endsWith(".tsx")) {
      results.push(rel);
    }
  }
  return results;
}

test("All internal static routes and public discovery links resolve to real App Router / public targets", () => {
  const validStaticPaths = new Set([
    "/",
    "/markets",
    "/privacy",
    "/terms",
    "/llms.txt",
    "/api/openapi.json",
    "/sitemap.xml",
    "/robots.txt",
    "#main-content",
    "#pilot-email",
  ]);

  // Verify public files & App Router targets actually exist on disk
  assert.ok(fs.existsSync(path.resolve(ROOT, "src/app/page.tsx")));
  assert.ok(fs.existsSync(path.resolve(ROOT, "src/app/markets/page.tsx")));
  assert.ok(fs.existsSync(path.resolve(ROOT, "src/app/markets/[country]/page.tsx")));
  assert.ok(fs.existsSync(path.resolve(ROOT, "src/app/results/[scanId]/page.tsx")));
  assert.ok(fs.existsSync(path.resolve(ROOT, "src/app/v/[slug]/page.tsx")));
  assert.ok(fs.existsSync(path.resolve(ROOT, "src/app/privacy/page.tsx")));
  assert.ok(fs.existsSync(path.resolve(ROOT, "src/app/terms/page.tsx")));
  assert.ok(fs.existsSync(path.resolve(ROOT, "src/app/not-found.tsx")));
  assert.ok(fs.existsSync(path.resolve(ROOT, "public/llms.txt")));
  assert.ok(fs.existsSync(path.resolve(ROOT, "src/app/api/openapi.json/route.ts")));
  assert.ok(fs.existsSync(path.resolve(ROOT, "src/app/sitemap.ts")));
  assert.ok(fs.existsSync(path.resolve(ROOT, "src/app/robots.ts")));

  const tsxFiles = [...walkTsxFiles("src/app"), ...walkTsxFiles("src/components")];
  for (const file of tsxFiles) {
    const content = readSrc(file);
    const staticHrefMatches = content.matchAll(/href="([^"]+)"/g);
    for (const match of staticHrefMatches) {
      const target = match[1];
      if (target.startsWith("http://") || target.startsWith("https://")) continue;

      if (target.startsWith("/markets/")) {
        const slug = target.slice("/markets/".length);
        assert.ok(
          Boolean(COUNTRY_SEO_PROFILES[slug]),
          `Market link ${target} in ${file} must exist in COUNTRY_SEO_PROFILES`
        );
      } else {
        assert.ok(
          validStaticPaths.has(target),
          `Internal link "${target}" in ${file} must point to a verified route or file`
        );
      }
    }
  }
});

test("Every Tier-1 & Tier-2 country maps to a valid /markets/[slug] SEO brief", () => {
  for (const pack of ALL_COUNTRY_LIST) {
    const slug = SHORT_CODE_TO_SEO_SLUG[pack.code.toLowerCase()];
    assert.ok(slug, `Missing SHORT_CODE_TO_SEO_SLUG for ${pack.code}`);
    assert.ok(COUNTRY_SEO_PROFILES[slug], `Missing COUNTRY_SEO_PROFILES entry for ${slug}`);
  }
});

test("Design-system consistency, navigation, accessibility, and pitch UX invariants hold across all pages", () => {
  const shell = readSrc("src/components/AppShell.tsx");
  assert.ok(shell.includes("usePathname"), "AppShell should highlight active nav route");
  assert.ok(shell.includes('href="/"') && shell.includes('href="/markets"'));
  assert.ok(shell.includes('href="/privacy"') && shell.includes('href="/terms"'));
  assert.ok(shell.includes('href="#main-content"'));

  const globalsCss = readSrc("src/app/globals.css");
  assert.ok(globalsCss.includes("scroll-behavior: smooth"));
  assert.ok(globalsCss.includes("@media print"));
  assert.ok(globalsCss.includes("textarea:focus-visible"));

  const uiPages = [
    "src/app/page.tsx",
    "src/app/markets/page.tsx",
    "src/app/markets/[country]/page.tsx",
    "src/app/results/[scanId]/page.tsx",
    "src/app/v/[slug]/page.tsx",
    "src/app/privacy/page.tsx",
    "src/app/terms/page.tsx",
    "src/app/not-found.tsx",
  ];
  for (const pagePath of uiPages) {
    const src = readSrc(pagePath);
    assert.ok(src.includes("<h1"), `${pagePath} must render a semantic <h1> heading`);
    assert.ok(
      src.includes("tracking-tight text-slate-900"),
      `${pagePath} must use consistent H1 typography tokens`
    );
    assert.ok(src.includes("min-h-[44px]"), `${pagePath} must provide accessible 44px CTAs`);
  }

  // Deep link from Markets & Market Brief -> Workspace pre-selected country + Tier 1-4 filters
  const home = readSrc("src/app/page.tsx");
  assert.ok(home.includes('get("country")'), "Home workspace must support ?country=XX pre-selection");
  assert.ok(home.includes("SHORT_CODE_TO_SEO_SLUG"), "Home workspace must cross-link to /markets/[slug]");
  assert.ok(home.includes("TIER3_COUNTRY_LIST") && home.includes("TIER4_COUNTRY_LIST"), "Home workspace must expose Tier-3 & Tier-4 filters");

  const marketsDir = readSrc("src/app/markets/page.tsx");
  assert.ok(marketsDir.includes("TIER3_COUNTRY_LIST") && marketsDir.includes("TIER4_COUNTRY_LIST"), "/markets directory must render Tier-3 & Tier-4 grids");

  const marketBrief = readSrc("src/app/markets/[country]/page.tsx");
  assert.ok(marketBrief.includes("/?country=${pack.code}"), "Market brief CTA must pre-select country");

  // Slide-over drawer Escape + backdrop dismissal and Printer icon distinction
  const results = readSrc("src/app/results/[scanId]/page.tsx");
  assert.ok(results.includes('e.key === "Escape"'), "Slide-over drawer must close on Escape");
  assert.ok(results.includes("stopPropagation"), "Slide-over drawer overlay must close on click outside");
  assert.ok(results.includes("<Printer"), "Results report must use Printer icon for Print/PDF Dossier");

  // Hosted Gate 2 page anchor offset and shareability
  const pilotPage = readSrc("src/app/v/[slug]/page.tsx");
  assert.ok(pilotPage.includes("scroll-mt-24"), "#pilot-email must offset below sticky header");
  assert.ok(pilotPage.includes("<Printer"), "Validation page must offer Print / PDF export");
  assert.ok(pilotPage.includes("Copy Pilot URL"), "Validation page must offer 1-click Copy Pilot URL");
});
