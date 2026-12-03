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

/** The results route is split into _components; read them together. */
function readResultsUi(): string {
  const dir = path.resolve(ROOT, "src/app/results/[scanId]/_components");
  const parts = fs.readdirSync(dir).filter((f) => f.endsWith(".tsx")).map((f) => fs.readFileSync(path.join(dir, f), "utf8"));
  return [readSrc("src/app/results/[scanId]/page.tsx"), ...parts].join("\n");
}

test("All internal static routes and public discovery links resolve to real App Router / public targets", () => {
  const validStaticPaths = new Set([
    "/",
    "/trending",
    "/scans",
    "/markets",
    "/analytics",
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
          validStaticPaths.has(target.split("?")[0]),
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
  const sidebarNav = readSrc("src/components/layout/Header.tsx");
  assert.ok(sidebarNav.includes("usePathname"), "Sidebar should highlight active nav route");
  assert.ok(sidebarNav.includes('href: "/"') && sidebarNav.includes('href: "/markets"'));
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
    "src/app/not-found.tsx",
  ];
  for (const pagePath of uiPages) {
    const src = pagePath.startsWith("src/app/results/") ? readResultsUi() : readSrc(pagePath);
    assert.ok(src.includes("<h1"), `${pagePath} must render a semantic <h1> heading`);
    assert.ok(
      src.includes("tracking-tight text-slate-900"),
      `${pagePath} must use consistent H1 typography tokens`
    );
    if (pagePath !== "src/app/page.tsx") {
      assert.ok(src.includes("min-h-[44px]"), `${pagePath} must provide accessible 44px CTAs`);
    }
  }

  // Deep link from Markets & Market Brief -> Workspace pre-selected country + Tier 1-4 filters
  const home = readSrc("src/app/page.tsx");
  assert.ok(home.includes("resolvedSearch.country"), "Home workspace must support ?country=XX pre-selection");
  const workspaceLoader = readSrc("src/lib/workspace/loadWorkspaceData.ts");
  assert.ok(workspaceLoader.includes("TIER3_COUNTRY_LIST") && workspaceLoader.includes("TIER4_COUNTRY_LIST"), "Home workspace must count Tier-3 & Tier-4 markets");

  const marketsDir = readSrc("src/app/markets/page.tsx");
  assert.ok(marketsDir.includes("const TIER_KEYS = [1, 2, 3, 4]") && marketsDir.includes("?tier="), "/markets must offer all 4 tiers as separate views");

  const marketBrief = readSrc("src/app/markets/[country]/page.tsx");
  assert.ok(marketBrief.includes("/?country=${pack.code}"), "Market brief CTA must pre-select country");

  // Slide-over drawer Escape + backdrop dismissal; results view has no print export action
  const results = readResultsUi();
  assert.ok(results.includes('e.key === "Escape"'), "Slide-over drawer must close on Escape");
  assert.ok(results.includes("stopPropagation"), "Slide-over drawer overlay must close on click outside");
  assert.ok(
    !results.includes("window.print()") && !results.includes("no-print"),
    "Results report must not include its Print/PDF export controls or print-only handling"
  );

  // Hosted Gate 2 page anchor offset and shareability
  const pilotPage = readSrc("src/app/v/[slug]/page.tsx");
  assert.ok(pilotPage.includes("scroll-mt-24"), "#pilot-email must offset below sticky header");
  assert.ok(pilotPage.includes("<Printer"), "Validation page must offer Print / PDF export");
  assert.ok(pilotPage.includes("Copy Pilot URL"), "Validation page must offer 1-click Copy Pilot URL");
});

test("Redesigned Workspace IA, SSR state hydration parity, ARIA semantics, and lazy-split modules hold", () => {
  // Server-rendered root page eliminates 0 -> N saved-scan hydration mismatch
  const rootPage = readSrc("src/app/page.tsx");
  assert.ok(
    rootPage.includes('export const dynamic = "force-dynamic"'),
    "src/app/page.tsx must dynamically hydrate initial scans on server"
  );
  assert.ok(
    rootPage.includes("initialJobs={initialJobs}"),
    "src/app/page.tsx must pass server-fetched jobs directly to WorkspaceDashboard"
  );

  // Workspace sections are separate routes linked from the header
  const sidebar = readSrc("src/components/layout/Header.tsx");
  for (const href of ["/scans", "/markets"]) {
    assert.ok(sidebar.includes(`href: "${href}"`), `Sidebar must link to ${href}`);
  }
  const dashboard = readSrc("src/components/workspace/WorkspaceDashboard.tsx");
  assert.ok(!dashboard.includes("\"overview\""), "Overview tab removed; New Scan is the landing page");

  // Standardized state views expose live regions, alerts, and 44px touch targets
  const stateViews = readSrc("src/components/ui/StateViews.tsx");
  assert.ok(stateViews.includes('role="status"'), "LoadingState must use role=status");
  assert.ok(stateViews.includes('role="alert"'), "ErrorState must use role=alert");
  assert.ok(stateViews.includes("PermissionDeniedState"), "PermissionDeniedState must exist");
  assert.ok(stateViews.includes("PartialDataBanner"), "PartialDataBanner must exist");
  assert.ok(stateViews.includes("TermHelpPill"), "TermHelpPill must exist");

  // Searchable 50-country selector supports region + tier filtering and aria-pressed
  const selector = readSrc("src/components/workspace/CountrySelector.tsx");
  assert.ok(selector.includes("SUPPORTED_REGIONS"), "CountrySelector must filter by region");
  assert.ok(selector.includes("aria-pressed"), "CountrySelector buttons must expose aria-pressed");

  // Benchmarks table splits Paid vs Blended and exposes provenance labels
  const benchmarks = readSrc("src/components/workspace/BenchmarksTable.tsx");
  assert.ok(
    benchmarks.includes("paid1000InstallsCost") && benchmarks.includes("blended1000InstallsCost"),
    "BenchmarksTable must render split Paid vs Blended 1,000-install columns"
  );
});
