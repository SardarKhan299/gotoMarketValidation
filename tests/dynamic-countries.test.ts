import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  ALL_COUNTRY_LIST,
  COUNTRY_PACK_SEEDS,
  TIER1_COUNTRY_LIST,
  TIER2_COUNTRY_LIST,
  TIER3_COUNTRY_LIST,
  TIER4_COUNTRY_LIST,
  resolveDynamicCountryPack,
} from "@/db/seedCountryPacks";
import {
  getMarketCostBenchmark,
  getProductMarketingEconomics,
} from "@/lib/engine/marketingEconomics";
import { COUNTRY_SEO_PROFILES, SHORT_CODE_TO_SEO_SLUG } from "@/lib/seo/siteConfig";

test("Tier-1 (16), Tier-2 (12), Tier-3 (12), and Tier-4 (10) packs cover 50 markets with zero pre-loaded static websites", () => {
  assert.equal(TIER1_COUNTRY_LIST.length, 16);
  assert.equal(TIER2_COUNTRY_LIST.length, 12);
  assert.equal(TIER3_COUNTRY_LIST.length, 12);
  assert.equal(TIER4_COUNTRY_LIST.length, 10);
  assert.equal(ALL_COUNTRY_LIST.length, 50);

  for (const pack of ALL_COUNTRY_LIST) {
    assert.ok(pack.code.length >= 2);
    assert.ok(pack.iso2.length === 2);
    assert.ok([1, 2, 3, 4].includes(pack.tier));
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
  const uruguay = resolveDynamicCountryPack("UY");
  assert.equal(uruguay.code, "UY");
  assert.equal(uruguay.iso2, "UY");
  assert.equal(uruguay.name, "Uruguay");
  assert.equal(uruguay.gl, "uy");
  assert.equal(uruguay.appStoreCountryCode, "uy");
  assert.deepEqual(uruguay.subreddits, []);
  assert.deepEqual(uruguay.complaintAndForumDomains, []);
  assert.ok(uruguay.nativePainQueries.length >= 3);
  assert.ok(uruguay.nativePainQueries[0].includes("Uruguay"));
});

test("Marketing economics and benchmarks localize cleanly across all 50 markets and dynamic runtime codes", () => {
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
  const uruguayBenchmark = getMarketCostBenchmark("UY");
  assert.equal(uruguayBenchmark.countryCode, "UY");
  assert.notEqual(uruguayBenchmark.countryName, "Netherlands");
  assert.ok(uruguayBenchmark.localPaymentAndTrustRequirements.includes(uruguayBenchmark.countryName));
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
  assert.ok(COUNTRY_PACK_SEEDS.ID.tier === 3 && COUNTRY_PACK_SEEDS.PK.tier === 4);
});

test("Programmatic SEO /markets pages generate dynamically across all 50 Tier-1 to Tier-4 countries", () => {
  assert.equal(Object.keys(COUNTRY_SEO_PROFILES).length, 50);
  assert.equal(SHORT_CODE_TO_SEO_SLUG.es, "spain-saas-market-validation");
  assert.equal(SHORT_CODE_TO_SEO_SLUG.in, "india-saas-market-validation");
  assert.equal(SHORT_CODE_TO_SEO_SLUG.id, "indonesia-saas-market-validation");
  assert.equal(SHORT_CODE_TO_SEO_SLUG.pk, "pakistan-saas-market-validation");
  assert.equal(SHORT_CODE_TO_SEO_SLUG.ng, "nigeria-saas-market-validation");
  assert.equal(SHORT_CODE_TO_SEO_SLUG.nl, "netherlands-saas-market-validation");
});
