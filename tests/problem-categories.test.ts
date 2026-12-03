import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { classifyProblemCategory, PROBLEM_CATEGORIES } from "@/lib/engine/problemCategories";
import { buildTransparencyAuditReport } from "@/lib/engine/auditReportBuilder";
import { evaluateHarvestedBatch } from "@/lib/engine/evaluateBatch";
import {
  deriveDynamicThemeSlug,
  isVerifiedPublicUrl,
  type RawHarvestedItem,
} from "@/lib/harvester/countryHarvester";
import type { EvidenceItemRow, QueryLogRow, ScanRow, Top5CandidateRow } from "@/db/schema";

test("classifyProblemCategory assigns accurate categories and avoids false substring matches", () => {
  const tax = classifyProblemCategory({
    themeSlug: "de-tax-filing-compliance",
    text: "Mandatory German e-rechnung & VAT filing fines deadline",
    platform: "Web / SaaS",
    evidenceClass: "B",
  });
  assert.equal(tax.id, "tax_einvoicing");

  const billing = classifyProblemCategory({
    themeSlug: "uk-subscription-billing-disputes",
    text: "Users complain about auto-renewal trap and cancel button missing",
    platform: "Web / SaaS",
    evidenceClass: "A",
  });
  assert.equal(billing.id, "billing_payments");

  const privacy = classifyProblemCategory({
    themeSlug: "nl-privacy-regulatory-audit",
    text: "GDPR DPA data protection consent enforcement audit",
    platform: "Web / SaaS",
    evidenceClass: "B",
  });
  assert.equal(privacy.id, "privacy_regulatory");

  const mobile = classifyProblemCategory({
    themeSlug: "se-mobile-app-auth-reliability",
    text: "1-star BankID login crash on iOS after latest update",
    platform: "iOS",
    evidenceClass: "A",
  });
  assert.equal(mobile.id, "mobile_reliability");

  // Ensure substrings inside "motorola" ("ato"), "cracks" ("cra"), "first" ("irs"), "database" ("bas")
  // do NOT falsely trigger Tax/VAT classification!
  const nonTaxMobile = classifyProblemCategory({
    themeSlug: "in-mobile-app-auth-reliability",
    text: "[r/motorola] First battery database sync broken on phone screen cracks",
    platform: "Android",
    evidenceClass: "A",
  });
  assert.notEqual(nonTaxMobile.id, "tax_einvoicing");
  assert.equal(nonTaxMobile.id, "mobile_reliability");
});

test("deriveDynamicThemeSlug strips domain brackets and ignores false substrings", () => {
  const motorolaSlug = deriveDynamicThemeSlug(
    "[r/motorola] First phone battery issue with database sync",
    "IN"
  );
  assert.equal(motorolaSlug.includes("tax-filing"), false);

  const appfiguresSlug = deriveDynamicThemeSlug(
    "[appfigures.com / sensortower.com / appfollow.io] App subscription pricing tier friction",
    "IN"
  );
  assert.equal(appfiguresSlug.includes("appfigures"), false);
  assert.equal(appfiguresSlug, "in-subscription-billing-disputes");

  const gstSlug = deriveDynamicThemeSlug(
    "[r/IndiaTax] GST e-invoicing reconciliation fails before monthly deadline",
    "IN"
  );
  assert.equal(gstSlug, "in-invoicing-e-billing");
});

test("isVerifiedPublicUrl validates real public HTTP/HTTPS URLs and rejects unsafe or fake URLs", () => {
  assert.equal(isVerifiedPublicUrl("https://www.reddit.com/r/IndiaTax/comments/1wwxk7i/gst/"), true);
  assert.equal(isVerifiedPublicUrl("https://play.google.com/store/apps/details?id=com.zoho.invoice"), true);
  assert.equal(isVerifiedPublicUrl("http://localhost:3000/test"), false);
  assert.equal(isVerifiedPublicUrl("https://example.com/fake"), false);
  assert.equal(isVerifiedPublicUrl("/relative/path"), false);
  assert.equal(isVerifiedPublicUrl("https://placeholder.internal/item"), false);
});

test("buildTransparencyAuditReport populates categoryBreakdown, top5CandidateCategories, and Tab 1 UI wiring", () => {
  const scan: ScanRow = {
    id: "scan_nl_cat01",
    userId: "workspace-owner",
    workspaceId: "ws_default",
    countryCode: "NL",
    countryName: "Netherlands",
    platformsJson: '["Web / SaaS","iOS"]',
    customTopic: null,
    targetCustomer: null,
    objective: null,
    idempotencyKey: null,
    jobId: null,
    status: "completed",
    totalCollected: 4,
    errorMessage: null,
    scoringVersion: "1.0.0",
    createdAt: "2026-11-26T10:00:00.000Z",
    updatedAt: "2026-11-26T10:00:00.000Z",
  };

  const baseProv = {
    sourceTitle: null,
    retrievedAt: "2026-11-26T10:00:00.000Z",
    sourceType: "observed_market_data" as const,
    verificationStatus: "public_url_verified",
  };

  const evidenceItems: EvidenceItemRow[] = [
    {
      ...baseProv,
      id: "ev_1",
      scanId: scan.id,
      evidenceCode: "EVD-001",
      platform: "Web / SaaS",
      evidenceClass: "B",
      themeSlug: "nl-tax-filing-compliance",
      sourceUrl: "https://www.belastingdienst.nl/btw-deadline",
      domainHost: "belastingdienst.nl",
      publishedDate: "2026-11-20",
      nativeExcerpt: "BTW filing penalty for late quarterly VAT declaration",
      englishTranslation: "BTW filing penalty for late quarterly VAT declaration",
      hasHardForcingEvent: true,
    },
    {
      ...baseProv,
      id: "ev_2",
      scanId: scan.id,
      evidenceCode: "EVD-002",
      platform: "Web / SaaS",
      evidenceClass: "A",
      themeSlug: "nl-tax-filing-compliance",
      sourceUrl: "https://www.reddit.com/r/Netherlands/comments/abc/vat",
      domainHost: "reddit.com",
      publishedDate: "2026-11-22",
      nativeExcerpt: "Freelancers struggle with quarterly VAT filing tools",
      englishTranslation: "Freelancers struggle with quarterly VAT filing tools",
      hasHardForcingEvent: true,
    },
    {
      ...baseProv,
      id: "ev_3",
      scanId: scan.id,
      evidenceCode: "EVD-003",
      platform: "iOS",
      evidenceClass: "A",
      themeSlug: "nl-subscription-billing-disputes",
      sourceUrl: "https://apps.apple.com/nl/app/id123456",
      domainHost: "apps.apple.com",
      publishedDate: "2026-11-23",
      nativeExcerpt: "1★ review: Impossible subscription cancel loop and surprise auto-renewal fee",
      englishTranslation: "1★ review: Impossible subscription cancel loop and surprise auto-renewal fee",
      hasHardForcingEvent: false,
    },
    {
      ...baseProv,
      id: "ev_4",
      scanId: scan.id,
      evidenceCode: "EVD-004",
      platform: "Web / SaaS",
      evidenceClass: "C",
      themeSlug: "nl-macro-1m-economic-social-strain",
      sourceUrl: "https://www.cbs.nl/en-gb/inflation",
      domainHost: "cbs.nl",
      publishedDate: "2026-11-21",
      nativeExcerpt: "[Macro 1M] Cost of living and inflation index in Netherlands",
      englishTranslation: "[Macro 1M] Cost of living and inflation index in Netherlands",
      hasHardForcingEvent: false,
    },
  ];

  const candidate: Top5CandidateRow = {
    id: "cand_nl_1",
    scanId: scan.id,
    rank: 1,
    themeSlug: "nl-tax-filing-compliance",
    problemTitle: "Netherlands (NL) Live Signal: Tax Filing Compliance",
    platformsJson: '["Web / SaaS"]',
    persona: "Dutch ZZP freelancers",
    problemScenario: "Quarterly VAT filing friction",
    currentAlternatives: "Spreadsheets",
    valueProposition: "Automated VAT prep",
    painScore: 5,
    wtpScore: 4,
    frequencyScore: 4,
    whitespaceScore: 4,
    organicScore: 4,
    urgencyScore: 4,
    finalScore: 86,
    verdict: "Tier 1 Go",
    killSwitchesJson: "[]",
    whyChooseJson: "{}",
    citedUrlsJson: JSON.stringify(["https://www.belastingdienst.nl/btw-deadline"]),
  };

  const queryLogs: QueryLogRow[] = [];
  const report = buildTransparencyAuditReport({
    scan,
    evidenceItems,
    queryLogs,
    top5Candidates: [candidate],
    competitorAudits: [],
  });

  assert.ok(report.categoryBreakdown.length >= 3);
  const taxCat = report.categoryBreakdown.find((c) => c.id === "tax_einvoicing");
  assert.ok(taxCat);
  assert.equal(taxCat.count, 2);
  assert.equal(taxCat.sampleProblems[0]?.sourceUrl.startsWith("https://"), true);

  const candCat = report.top5CandidateCategories[candidate.id];
  assert.ok(candCat);
  assert.equal(candCat.categoryId, "tax_einvoicing");
  assert.equal(candCat.categoryLabel, PROBLEM_CATEGORIES.tax_einvoicing.label);
  assert.equal(candCat.matchedProblems.length, 2);
  assert.ok(candCat.matchedProblems.some((p) => p.sourceUrl.includes("reddit.com")));

  assert.equal(report.part2ProblemRegister[0]?.categoryId, "tax_einvoicing");
  assert.equal(report.part2ProblemRegister[2]?.categoryId, "billing_payments");

  const resultsDir = path.resolve(process.cwd(), "src/app/results/[scanId]/_components");
  const resultsUi = fs
    .readdirSync(resultsDir)
    .map((f) => fs.readFileSync(path.join(resultsDir, f), "utf8"))
    .join("\n") + fs.readFileSync(path.resolve(process.cwd(), "src/components/workspace/problem-register/ProblemRegisterToolbar.tsx"), "utf8");
  assert.ok(resultsUi.includes("complain about"));
  assert.ok(resultsUi.includes("Real Problems Found in This Category"));
  assert.ok(resultsUi.includes('aria-label="Filter by category"'));
});

test("evaluateHarvestedBatch guarantees Top 5 opportunities never repeat the same category", async () => {
  const clusters: Array<{
    slug: string;
    platform: "Web / SaaS" | "Android" | "iOS";
    cls: "A" | "B";
    text: string;
    count: number;
  }> = [
    {
      slug: "de-tax-filing-compliance",
      platform: "Web / SaaS",
      cls: "B",
      text: "VAT quarterly filing deadline fine risk",
      count: 6,
    },
    {
      slug: "de-invoicing-e-billing",
      platform: "Web / SaaS",
      cls: "B",
      text: "Mandatory E-Rechnung e-invoicing XML mismatch",
      count: 5,
    },
    {
      slug: "de-privacy-regulatory-audit",
      platform: "Web / SaaS",
      cls: "B",
      text: "DSGVO GDPR data protection consent fine",
      count: 4,
    },
    {
      slug: "de-subscription-billing-disputes",
      platform: "Web / SaaS",
      cls: "A",
      text: "Auto-renewal subscription cancel refund dispute",
      count: 4,
    },
    {
      slug: "de-mobile-app-auth-reliability",
      platform: "iOS",
      cls: "A",
      text: "1-star crash on iOS login after latest update",
      count: 3,
    },
    {
      slug: "de-contractor-classification",
      platform: "Web / SaaS",
      cls: "A",
      text: "Scheinselbständigkeit freelancer classification risk",
      count: 3,
    },
  ];

  const items: RawHarvestedItem[] = [];
  let seq = 1;
  for (const c of clusters) {
    for (let i = 0; i < c.count; i++) {
      items.push({
        evidenceCode: `EVD-${String(seq++).padStart(3, "0")}`,
        platform: c.platform,
        evidenceClass: c.cls,
        themeSlug: c.slug,
        sourceUrl: `https://reddit.com/r/de/comments/${seq}/${c.slug}`,
        domainHost: "reddit.com",
        publishedDate: "2026-11-25",
        nativeExcerpt: `${c.text} #${i}`,
        englishTranslation: `${c.text} #${i}`,
        hasHardForcingEvent: c.cls === "B",
      });
    }
  }

  const res = await evaluateHarvestedBatch({
    countryCode: "DE",
    countryName: "Germany",
    items,
  });

  assert.equal(res.top5Candidates.length, 5);
  const categoryIds = res.top5Candidates.map(
    (c) =>
      c.categoryId ??
      classifyProblemCategory({ themeSlug: c.themeSlug, text: c.problemTitle }).id
  );
  assert.equal(
    new Set(categoryIds).size,
    res.top5Candidates.length,
    `Top 5 must never repeat a category, got: ${categoryIds.join(", ")}`
  );
});
