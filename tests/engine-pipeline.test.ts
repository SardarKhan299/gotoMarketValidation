import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateDeterministicScore,
  evaluateHarvestedBatch,
  scrubPiiDeterministic,
} from "@/lib/engine/evaluateBatch";
import {
  buildCsvAuditExport,
  buildMarkdownAuditExport,
  buildTransparencyAuditReport,
} from "@/lib/engine/auditReportBuilder";
import { buildPitchKitForCandidate } from "@/lib/engine/pitchKitGenerator";
import type { EvidenceItemRow, QueryLogRow, ScanRow, Top5CandidateRow } from "@/db/schema";
import type { RawHarvestedItem } from "@/lib/harvester/countryHarvester";

test("scrubPiiDeterministic masks emails, IBANs, phone numbers, and handles", () => {
  const raw = "Contact john.doe@example.com or @johndoe, IBAN NL91ABNA0417164300, tel +31 6 12345678";
  const scrubbed = scrubPiiDeterministic(raw);
  assert.equal(scrubbed.includes("john.doe@example.com"), false);
  assert.equal(scrubbed.includes("NL91ABNA0417164300"), false);
  assert.equal(scrubbed.includes("12345678"), false);
  assert.equal(scrubbed.includes("@johndoe"), false);
  assert.ok(scrubbed.includes("[REDACTED_EMAIL]"));
  assert.ok(scrubbed.includes("[REDACTED_IBAN]"));
  assert.ok(scrubbed.includes("[REDACTED_PHONE]"));
  assert.ok(scrubbed.includes("@[REDACTED_USER]"));
});

test("calculateDeterministicScore enforces weighted 0-100 math and Kill-Switches 1 & 2", () => {
  const high = calculateDeterministicScore({
    pain: 5,
    wtp: 5,
    frequency: 4,
    whitespace: 4,
    organic: 4,
    urgency: 4,
    triggersLegalLiability: false,
  });
  assert.equal(high.rawScore, 5 * 5 + 5 * 4 + 4 * 3 + 4 * 3 + 4 * 3 + 4 * 2);
  assert.equal(high.finalScore, 89);
  assert.equal(high.verdict, "Tier 1 Go");
  assert.equal(high.killSwitches.length, 0);

  const ks1 = calculateDeterministicScore({
    pain: 5,
    wtp: 5,
    frequency: 5,
    whitespace: 5,
    organic: 1,
    urgency: 5,
    triggersLegalLiability: false,
  });
  assert.equal(ks1.finalScore, 49);
  assert.equal(ks1.verdict, "No-Go");
  assert.equal(ks1.killSwitches.length, 1);

  const ks2 = calculateDeterministicScore({
    pain: 5,
    wtp: 5,
    frequency: 5,
    whitespace: 5,
    organic: 5,
    urgency: 5,
    triggersLegalLiability: true,
  });
  assert.equal(ks2.finalScore, 49);
  assert.equal(ks2.verdict, "No-Go");
  assert.equal(ks2.killSwitches.length, 1);
});

test("evaluateHarvestedBatch separates macro context clusters from product candidates and computes IDEO DVF", async () => {
  const items: RawHarvestedItem[] = [
    {
      evidenceCode: "EVD-001",
      platform: "Web / SaaS",
      evidenceClass: "C",
      themeSlug: "es-macro-1m-economic-social-strain",
      sourceUrl: "https://example.es/macro1",
      domainHost: "example.es",
      publishedDate: "2026-11-20",
      nativeExcerpt: "[Macro 1M · Immediate Economic & Social Strain] CPI rises 3.2%",
      englishTranslation: "[Macro 1M · Immediate Economic & Social Strain] CPI rises 3.2%",
      hasHardForcingEvent: true,
    },
    {
      evidenceCode: "EVD-002",
      platform: "Web / SaaS",
      evidenceClass: "C",
      themeSlug: "es-macro-1m-economic-social-strain",
      sourceUrl: "https://example.es/macro2",
      domainHost: "ine.es",
      publishedDate: "2026-11-19",
      nativeExcerpt: "[Macro 1M · Immediate Economic & Social Strain] SME investment delayed",
      englishTranslation: "[Macro 1M · Immediate Economic & Social Strain] SME investment delayed",
      hasHardForcingEvent: true,
    },
    ...[
      {
        topic: "tax-filing-compliance",
        webText: "Verifactu mandatory AEAT quarterly VAT tax deadline fine risk",
        iosText: "1★ mandatory AEAT VAT export crash on tax return",
      },
      {
        topic: "privacy-regulatory-audit",
        webText: "GDPR privacy consent compliance fine from Spanish AEPD regulator",
        iosText: "1★ cookie consent and GDPR data audit broken in mobile SDK",
      },
      {
        topic: "subscription-billing-disputes",
        webText: "Recurring subscription cancellation trap and overcharged annual renewal fee",
        iosText: "1★ impossible subscription cancel flow and unexpected billing refund denial",
      },
    ].flatMap(({ topic, webText, iosText }, tIdx): RawHarvestedItem[] => [
      {
        evidenceCode: `EVD-1${tIdx}1`,
        platform: "Web / SaaS",
        evidenceClass: "A",
        themeSlug: `es-${topic}`,
        sourceUrl: `https://reddit.com/r/es/comments/${tIdx}a`,
        domainHost: "reddit.com",
        publishedDate: "2026-11-21",
        nativeExcerpt: webText,
        englishTranslation: webText,
        hasHardForcingEvent: true,
      },
      {
        evidenceCode: `EVD-1${tIdx}2`,
        platform: "iOS",
        evidenceClass: "B",
        themeSlug: `es-${topic}`,
        sourceUrl: `https://apps.apple.com/es/app/id${100 + tIdx}`,
        domainHost: "apps.apple.com",
        publishedDate: "2026-11-22",
        nativeExcerpt: iosText,
        englishTranslation: iosText,
        hasHardForcingEvent: true,
      },
    ]),
  ];

  const res = await evaluateHarvestedBatch({
    countryCode: "ES",
    countryName: "Spain",
    items,
  });

  assert.equal(res.top5Candidates.length, 3);
  for (const cand of res.top5Candidates) {
    assert.equal(cand.themeSlug.includes("-macro-"), false);
    assert.ok(cand.whyChoose.ideoDesirability?.length);
    assert.ok(cand.whyChoose.ideoFeasibility?.includes("Spain"));
    assert.ok(cand.whyChoose.ideoViability?.includes("€"));
    assert.ok(cand.whyChoose.verificationAudit?.includes("Recurrence"));
    assert.ok(cand.whyChoose.antiFeatureChecklist);
    assert.equal(cand.whyChoose.antiFeatureChecklist?.hardForcingEvent, true);
    assert.equal(cand.whyChoose.antiFeatureChecklist?.passedKillOrPivotGate, true);
  }
});

test("buildTransparencyAuditReport builds Step 1 Foundation, Phase 1 Exit Gate & localized exports", () => {
  const scan: ScanRow = {
    id: "scan_in_test01",
    userId: "workspace-owner",
    workspaceId: "ws_default",
    countryCode: "IN",
    countryName: "India",
    platformsJson: '["Web / SaaS","Android","iOS"]',
    customTopic: null,
    targetCustomer: null,
    objective: null,
    idempotencyKey: null,
    jobId: null,
    status: "completed",
    totalCollected: 60,
    errorMessage: null,
    scoringVersion: "1.0.0",
    createdAt: "2026-11-24T12:00:00.000Z",
    updatedAt: "2026-11-24T12:00:00.000Z",
  };

  const domains = ["reddit.com", "play.google.com", "apps.apple.com", "rbi.org.in"];
  const evidenceItems: EvidenceItemRow[] = Array.from({ length: 60 }, (_, idx) => {
    const cls = idx < 28 ? "A" : idx < 42 ? "B" : idx < 52 ? "C" : "D";
    const domain = domains[idx % domains.length];
    const themeIdx = idx % 4;
    const prefix =
      idx === 0
        ? "[Step 1 · Open Government & Statistics] Data Portal India — "
        : idx === 1
          ? "[Macro 1M · Immediate Economic & Social Strain] CPI food inflation report "
          : idx === 2
            ? "[Macro 3M · Infrastructure & Supply Chain Bottlenecks] Logistics corridor delay "
            : idx === 3
              ? "[Macro 6M · Macro Transitions & Geopolitics] Green grid & export shift "
              : "";
    return {
      id: `ev_${idx}`,
      scanId: scan.id,
      evidenceCode: `EVD-${String(idx + 1).padStart(3, "0")}`,
      platform: idx % 3 === 0 ? "Web / SaaS" : idx % 3 === 1 ? "Android" : "iOS",
      evidenceClass: cls,
      themeSlug:
        idx === 1
          ? "in-macro-1m-economic-social-strain"
          : idx === 2
            ? "in-macro-3m-infrastructure-supply"
            : idx === 3
              ? "in-macro-6m-transitions-geopolitics"
              : `in-theme-${themeIdx}`,
      sourceTitle: `Sample live pain #${idx}`,
      sourceUrl: `https://${domain}/item/${idx}`,
      domainHost: domain,
      publishedDate: "2026-11-24",
      retrievedAt: "2026-11-24T12:00:00.000Z",
      sourceType: cls === "C" ? "verified_source_fact" : "observed_market_data",
      verificationStatus: "public_url_verified",
      nativeExcerpt: `${prefix}Sample live pain #${idx}`,
      englishTranslation: `${prefix}Sample live pain #${idx}`,
      hasHardForcingEvent: cls === "B",
    };
  });

  const queryLogs: QueryLogRow[] = [
    {
      id: "q_1",
      scanId: scan.id,
      platform: "Web / SaaS",
      evidenceClass: "A",
      queryOrEndpoint: "https://news.google.com/rss/search?q=India+GST",
      targetDomain: "news.google.com",
      resultsCount: 25,
      executedAt: "2026-11-24T12:00:01.000Z",
    },
    {
      id: "q_2",
      scanId: scan.id,
      platform: "Android",
      evidenceClass: "A",
      queryOrEndpoint: "https://play.google.com/store/search?q=GST&gl=in",
      targetDomain: "play.google.com",
      resultsCount: 15,
      executedAt: "2026-11-24T12:00:02.000Z",
    },
  ];

  const candidate: Top5CandidateRow = {
    id: "cand_in_1",
    scanId: scan.id,
    rank: 1,
    themeSlug: "in-gst-e-invoicing-reconciliation",
    problemTitle: "India (IN) Live Signal: GST E-Invoicing Reconciliation",
    platformsJson: '["Web / SaaS","Android"]',
    persona: "Indian MSMEs reconciling monthly GSTR-2B filings",
    problemScenario: "Manual GST invoice mismatches trigger ITC blocks",
    currentAlternatives: "Spreadsheet reconciliation",
    valueProposition: "Automated GSTR-2B mismatch detector",
    painScore: 5,
    wtpScore: 4,
    frequencyScore: 5,
    whitespaceScore: 4,
    organicScore: 4,
    urgencyScore: 4,
    finalScore: 86,
    verdict: "Tier 1 Go",
    killSwitchesJson: "[]",
    whyChooseJson: JSON.stringify({
      forcingEvent: "GST portal monthly filing cutoff",
      financialStakes: "Blocked ITC penalties",
      provenSpend: "Existing CA & ERP spend",
      zeroCacChannel: "r/IndiaTax & MSME forums",
      antiFeatureExcluded: "Full ERP billing suite",
    }),
    citedUrlsJson: JSON.stringify(["https://reddit.com/r/IndiaTax/comments/123"]),
  };

  const report = buildTransparencyAuditReport({
    scan,
    evidenceItems,
    queryLogs,
    top5Candidates: [candidate],
    competitorAudits: [],
  });

  assert.equal(report.phase1ExitGate.passedAllGates, true);
  assert.equal(report.phase1ExitGate.passedClassECap, true);
  assert.equal(report.phase1ExitGate.passedDuplicateCap, true);
  assert.equal(report.phase1ExitGate.singleDomainMaxPct, 25);
  assert.equal(report.part1Breakdown.byClass.length, 5);
  assert.equal(report.masterKpiTable.length, 6);
  assert.ok(report.part2ProblemRegister[0].conceptId.length > 0);
  assert.ok(report.part2ProblemRegister[0].persona.length > 0);
  assert.ok(report.part2ProblemRegister[0].impactWorkaround.length > 0);
  assert.ok(report.part2ProblemRegister[0].businessIdea.length > 0);
  assert.equal(report.step1Foundation.portalGroups.length, 3);
  assert.equal(report.step1Foundation.macroHorizons.length, 3);
  assert.equal(report.step1Foundation.websitesSearched.length, 2);
  assert.equal(report.part4DiscoveryWebsites.length, 4);

  const md = buildMarkdownAuditExport({ scan, top5Candidates: [candidate], report });
  assert.ok(md.includes("Websites Searched For"));
  assert.ok(md.includes("Websites Reached That Contained Data"));
  assert.ok(md.includes("Master Execution & Self-Evaluation KPI Summary"));
  assert.ok(md.includes("₹"));

  const csv = buildCsvAuditExport(report);
  assert.ok(csv.includes("Concept ID"));
  assert.ok(csv.includes("Persona"));
  assert.ok(csv.includes("EVD-001"));
  assert.ok(csv.includes("EVD-060"));

  const kit = buildPitchKitForCandidate(candidate, "IN", "India");
  assert.ok(kit.outreachDm.includes("reddit.com"));
  assert.ok(kit.interviewScript[3].question.includes("₹"));
  assert.ok(kit.interviewScript[3].question.includes("INR"));
  assert.ok(kit.slug.includes("in-gst-e-invoicing-reconciliation"));
  assert.equal(kit.landingCopy.validationTrack, "b2b_saas");
  assert.equal(kit.landingCopy.gate2SignupTargetPct, 5);

  // Verify Bilingual Native + EN Prompts and Mobile App Track (Section 11)
  const nlMobileCandidate: Top5CandidateRow = {
    ...candidate,
    id: "cand_nl_mob",
    scanId: "scan_nl_mob01",
    platformsJson: '["Android","iOS"]',
    themeSlug: "nl-offline-receipt-vault",
    problemTitle: "Netherlands (NL) Offline Receipt Vault",
  };
  const nlMobKit = buildPitchKitForCandidate(nlMobileCandidate, "NL", "Netherlands");
  assert.ok(nlMobKit.outreachDm.includes("Hoi [Naam]"));
  assert.ok(nlMobKit.interviewScript[0].question.includes("NL:"));
  assert.ok(nlMobKit.interviewScript[0].question.includes("EN:"));
  assert.ok(nlMobKit.landingCopy.nativeHeadlinePrompt?.includes("NL:"));
  assert.ok(nlMobKit.landingCopy.storePreOrderUrl?.includes("apps.apple.com/nl/"));
  assert.equal(nlMobKit.landingCopy.validationTrack, "mobile_app");
  assert.equal(nlMobKit.landingCopy.gate2SignupTargetPct, 8);
});
