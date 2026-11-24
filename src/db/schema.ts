import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const countryPacks = sqliteTable("country_packs", {
  code: text("code").primaryKey(),
  name: text("name").notNull(),
  language: text("language").notNull(),
  currency: text("currency").notNull(),
  gl: text("gl").notNull(),
  hl: text("hl").notNull(),
  appStoreCountryCode: text("app_store_country_code").notNull(),
  subredditsJson: text("subreddits_json").notNull(),
  complaintAndForumDomainsJson: text("complaint_and_forum_domains_json").notNull(),
  regulatoryDomainsJson: text("regulatory_domains_json").notNull(),
  macroStatsDomainsJson: text("macro_stats_domains_json").notNull(),
  competitorIntelligenceDomainsJson: text("competitor_intelligence_domains_json").notNull(),
  nativePainQueriesJson: text("native_pain_queries_json").notNull(),
  topIosAppIdsJson: text("top_ios_app_ids_json").notNull(),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(CURRENT_TIMESTAMP)`),
});

export const scans = sqliteTable(
  "scans",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().default("default-user"),
    countryCode: text("country_code").notNull(),
    countryName: text("country_name").notNull(),
    platformsJson: text("platforms_json").notNull(),
    status: text("status", { enum: ["running", "completed", "failed"] })
      .notNull()
      .default("running"),
    totalCollected: integer("total_collected").notNull().default(0),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(CURRENT_TIMESTAMP)`),
  },
  (table) => [
    index("scans_country_code_idx").on(table.countryCode),
    index("scans_created_at_idx").on(table.createdAt),
  ]
);

export const evidenceItems = sqliteTable(
  "evidence_items",
  {
    id: text("id").primaryKey(),
    scanId: text("scan_id")
      .notNull()
      .references(() => scans.id, { onDelete: "cascade" }),
    evidenceCode: text("evidence_code").notNull(),
    platform: text("platform").notNull(),
    evidenceClass: text("evidence_class", { enum: ["A", "B", "C", "D"] }).notNull(),
    themeSlug: text("theme_slug"),
    sourceUrl: text("source_url").notNull(),
    domainHost: text("domain_host").notNull(),
    publishedDate: text("published_date"),
    nativeExcerpt: text("native_excerpt").notNull(),
    englishTranslation: text("english_translation"),
    hasHardForcingEvent: integer("has_hard_forcing_event", { mode: "boolean" })
      .notNull()
      .default(false),
  },
  (table) => [
    index("evidence_items_scan_id_idx").on(table.scanId),
    index("evidence_items_theme_slug_idx").on(table.themeSlug),
    index("evidence_items_class_idx").on(table.evidenceClass),
  ]
);

export const queryLogs = sqliteTable(
  "query_execution_logs",
  {
    id: text("id").primaryKey(),
    scanId: text("scan_id")
      .notNull()
      .references(() => scans.id, { onDelete: "cascade" }),
    platform: text("platform").notNull(),
    evidenceClass: text("evidence_class", { enum: ["A", "B", "C", "D"] }).notNull(),
    queryOrEndpoint: text("query_or_endpoint").notNull(),
    targetDomain: text("target_domain"),
    resultsCount: integer("results_count").notNull().default(0),
    executedAt: text("executed_at")
      .notNull()
      .default(sql`(CURRENT_TIMESTAMP)`),
  },
  (table) => [index("query_logs_scan_id_idx").on(table.scanId)]
);

export const top5Candidates = sqliteTable(
  "top5_candidates",
  {
    id: text("id").primaryKey(),
    scanId: text("scan_id")
      .notNull()
      .references(() => scans.id, { onDelete: "cascade" }),
    rank: integer("rank").notNull(),
    themeSlug: text("theme_slug").notNull(),
    problemTitle: text("problem_title").notNull(),
    platformsJson: text("platforms_json").notNull(),
    persona: text("persona").notNull(),
    problemScenario: text("problem_scenario").notNull(),
    currentAlternatives: text("current_alternatives").notNull(),
    valueProposition: text("value_proposition").notNull(),
    painScore: integer("pain_score").notNull(),
    wtpScore: integer("wtp_score").notNull(),
    frequencyScore: integer("frequency_score").notNull(),
    whitespaceScore: integer("whitespace_score").notNull(),
    organicScore: integer("organic_score").notNull(),
    urgencyScore: integer("urgency_score").notNull(),
    finalScore: integer("final_score").notNull(),
    verdict: text("verdict", { enum: ["Tier 1 Go", "Tier 2 Hold", "No-Go"] }).notNull(),
    killSwitchesJson: text("kill_switches_json").notNull(),
    whyChooseJson: text("why_choose_json").notNull(),
    citedUrlsJson: text("cited_urls_json").notNull(),
  },
  (table) => [
    index("top5_candidates_scan_id_idx").on(table.scanId),
    index("top5_candidates_rank_idx").on(table.rank),
  ]
);

export const competitorAudits = sqliteTable(
  "competitor_audits",
  {
    id: text("id").primaryKey(),
    candidateId: text("candidate_id")
      .notNull()
      .references(() => top5Candidates.id, { onDelete: "cascade" }),
    incumbentName: text("incumbent_name").notNull(),
    platform: text("platform").notNull(),
    pricingModel: text("pricing_model").notNull(),
    verifiedWeakness: text("verified_weakness").notNull(),
    competitorUrl: text("competitor_url").notNull(),
    reviewSourceUrl: text("review_source_url").notNull(),
  },
  (table) => [index("competitor_audits_candidate_id_idx").on(table.candidateId)]
);

export const validationPages = sqliteTable(
  "validation_pages",
  {
    id: text("id").primaryKey(),
    candidateId: text("candidate_id")
      .notNull()
      .references(() => top5Candidates.id, { onDelete: "cascade" }),
    slug: text("slug").notNull().unique(),
    locale: text("locale").notNull().default("en"),
    outreachDm: text("outreach_dm").notNull(),
    interviewScriptJson: text("interview_script_json").notNull(),
    landingCopyJson: text("landing_copy_json").notNull(),
    calculatorQuestionsJson: text("calculator_questions_json").notNull(),
    depositCents: integer("deposit_cents").notNull().default(1500),
    visitorsCount: integer("visitors_count").notNull().default(0),
    signupsCount: integer("signups_count").notNull().default(0),
    depositsCount: integer("deposits_count").notNull().default(0),
    interviewsTotal: integer("interviews_total").notNull().default(0),
    interviewsConfirmed: integer("interviews_confirmed").notNull().default(0),
  },
  (table) => [
    index("validation_pages_candidate_id_idx").on(table.candidateId),
    index("validation_pages_slug_idx").on(table.slug),
  ]
);

export const validationLeads = sqliteTable(
  "validation_leads",
  {
    id: text("id").primaryKey(),
    validationPageId: text("validation_page_id")
      .notNull()
      .references(() => validationPages.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    email: text("email").notNull(),
    exposureScore: integer("exposure_score").notNull().default(0),
    depositCents: integer("deposit_cents").notNull().default(0),
    stripeSessionId: text("stripe_session_id"),
    paymentStatus: text("payment_status", {
      enum: ["waitlist", "pending_stripe", "paid_stripe", "simulated_deposit"],
    })
      .notNull()
      .default("waitlist"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(CURRENT_TIMESTAMP)`),
  },
  (table) => [
    index("validation_leads_page_idx").on(table.validationPageId),
    index("validation_leads_slug_idx").on(table.slug),
  ]
);

export const analyticsEvents = sqliteTable(
  "analytics_events",
  {
    id: text("id").primaryKey(),
    sessionId: text("session_id").notNull(),
    route: text("route").notNull(),
    section: text("section").notNull().default("overview"),
    eventType: text("event_type", {
      enum: ["page_view", "heartbeat", "tab_switch", "scan_run", "waitlist_signup", "stripe_deposit"],
    }).notNull(),
    eventCount: integer("event_count").notNull().default(1),
    durationSeconds: integer("duration_seconds").notNull().default(0),
    countryCode: text("country_code").notNull().default("UNKNOWN"),
    deviceType: text("device_type").notNull().default("Desktop"),
    uiLang: text("ui_lang").notNull().default("en"),
    utmSource: text("utm_source").notNull().default("direct"),
    utmMedium: text("utm_medium").notNull().default("organic"),
    utmCampaign: text("utm_campaign").notNull().default("none"),
    utmContent: text("utm_content"),
    referrer: text("referrer"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(CURRENT_TIMESTAMP)`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(CURRENT_TIMESTAMP)`),
  },
  (table) => [
    index("analytics_events_session_idx").on(table.sessionId),
    index("analytics_events_route_idx").on(table.route),
    index("analytics_events_campaign_idx").on(table.utmCampaign),
    index("analytics_events_country_idx").on(table.countryCode),
    index("analytics_events_created_at_idx").on(table.createdAt),
    index("analytics_events_updated_at_idx").on(table.updatedAt),
  ]
);

export type CountryPackRow = typeof countryPacks.$inferSelect;
export type ScanRow = typeof scans.$inferSelect;
export type EvidenceItemRow = typeof evidenceItems.$inferSelect;
export type QueryLogRow = typeof queryLogs.$inferSelect;
export type Top5CandidateRow = typeof top5Candidates.$inferSelect;
export type CompetitorAuditRow = typeof competitorAudits.$inferSelect;
export type ValidationPageRow = typeof validationPages.$inferSelect;
export type ValidationLeadRow = typeof validationLeads.$inferSelect;
export type AnalyticsEventRow = typeof analyticsEvents.$inferSelect;
