import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  ALL_COUNTRY_LIST,
  COUNTRY_PACK_SEEDS,
  TIER1_COUNTRY_LIST,
  TIER2_COUNTRY_LIST,
  resolveDynamicCountryPack,
} from "@/db/seedCountryPacks";
import {
  getMarketCostBenchmark,
  getProductMarketingEconomics,
} from "@/lib/engine/marketingEconomics";
import { COUNTRY_SEO_PROFILES, SHORT_CODE_TO_SEO_SLUG } from "@/lib/seo/siteConfig";

test("Tier-1 (16) and Tier-2 (12) packs cover 28 markets with zero pre-loaded static websites", () => {
  assert.equal(TIER1_COUNTRY_LIST.length, 16);
  assert.equal(TIER2_COUNTRY_LIST.length, 12);
  assert.equal(ALL_COUNTRY_LIST.length, 28);

  for (const pack of ALL_COUNTRY_LIST) {
    assert.ok(pack.code.length >= 2);
    assert.ok(pack.iso2.length === 2);
    assert.ok(pack.tier === 1 || pack.tier === 2);
    assert.ok(pack.gl.length === 2);
    assert.ok(pack.hl.length === 2);
    assert.ok(pack.appStoreCountryCode.length === 2);

    // Mandatory dynamic-only invariant: zero pre-loaded websites or app IDs
    assert.deepEqual(pack.subreddits, []);
    assert.deepEqual(pack.complaintAndForumDomains, []);
    assert.deepEqual(pack.regulatoryDomains, []);
    assert.deepEqual(pack.macroStatsDomains, []);
    assert.deepEqual(pack.competitorIntelligenceDomains, []);
    assert.deepEqual(pack.topIosAppIds, []);
  }
});

test("resolveDynamicCountryPack dynamically constructs arbitrary runtime markets", () => {
  const argentina = resolveDynamicCountryPack("AR");
  assert.equal(argentina.code, "AR");
  assert.equal(argentina.iso2, "AR");
  assert.equal(argentina.name, "Argentina");
  assert.equal(argentina.gl, "ar");
  assert.equal(argentina.appStoreCountryCode, "ar");
  assert.deepEqual(argentina.subreddits, []);
  assert.deepEqual(argentina.complaintAndForumDomains, []);
  assert.ok(argentina.nativePainQueries.length >= 3);
  assert.ok(argentina.nativePainQueries[0].includes("Argentina"));
});

test("Marketing economics and benchmarks localize cleanly across all 28 markets and dynamic runtime codes", () => {
  for (const pack of ALL_COUNTRY_LIST) {
    const benchmark = getMarketCostBenchmark(pack.code);
    assert.equal(benchmark.countryCode, pack.code);
    assert.equal(benchmark.countryName, pack.name);
    assert.equal(benchmark.currency, pack.currency);
    assert.ok(benchmark.currencySymbol.length > 0);
    assert.ok(benchmark.avgSearchCpc.includes(benchmark.currencySymbol.trim()));

    const econ = getProductMarketingEconomics({
      themeSlug: `${pack.code.toLowerCase()}-tax-compliance`,
      problemTitle: `${pack.name} Tax Filing Automation`,
      countryCode: pack.code,
      rank: 1,
    });
    assert.equal(econ.currencySymbol, benchmark.currencySymbol);
    assert.ok(econ.ltvToCacRatio >= 4);
    assert.equal(econ.keywords.length, 3);
  }

  // Ensure an unknown runtime country does not leak Netherlands / Euro defaults
  const turkeyBenchmark = getMarketCostBenchmark("TR");
  assert.equal(turkeyBenchmark.countryCode, "TR");
  assert.notEqual(turkeyBenchmark.countryName, "Netherlands");
  assert.ok(turkeyBenchmark.localPaymentAndTrustRequirements.includes(turkeyBenchmark.countryName));
});

test("No country-hardcoded static site filters remain inside live harvester source", () => {
  const harvesterSource = fs.readFileSync(
    path.resolve(process.cwd(), "src/lib/harvester/countryHarvester.ts"),
    "utf8"
  );
  assert.equal(
    harvesterSource.includes('pack.code === "NL"'),
    false,
    "Harvester must not contain NL-specific hardcoded site queries"
  );
  assert.ok(COUNTRY_PACK_SEEDS.JP.gl === "jp" && COUNTRY_PACK_SEEDS.ES.gl === "es");
});

test("Programmatic SEO /markets pages generate dynamically across all 28 Tier-1 & Tier-2 countries", () => {
  assert.equal(Object.keys(COUNTRY_SEO_PROFILES).length, 28);
  assert.equal(SHORT_CODE_TO_SEO_SLUG.es, "spain-saas-market-validation");
  assert.equal(SHORT_CODE_TO_SEO_SLUG.in, "india-saas-market-validation");
  assert.equal(SHORT_CODE_TO_SEO_SLUG.jp, "japan-saas-market-validation");
  assert.equal(SHORT_CODE_TO_SEO_SLUG.nl, "netherlands-saas-market-validation");
});
