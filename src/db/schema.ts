import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const SCAN_STATUS_VALUES = [
  "queued",
  "running",
  "completed",
  "completed_with_errors",
  "failed",
  "cancelled",
] as const;
export type ScanStatusValue = (typeof SCAN_STATUS_VALUES)[number];

export const EVIDENCE_SOURCE_TYPES = [
  "verified_source_fact",
  "observed_market_data",
  "third_party_estimate",
  "model_estimate",
  "ai_interpretation",
  "user_assumption",
] as const;
export type EvidenceSourceType = (typeof EVIDENCE_SOURCE_TYPES)[number];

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
    workspaceId: text("workspace_id").notNull().default("ws_default"),
    countryCode: text("country_code").notNull(),
    countryName: text("country_name").notNull(),
    platformsJson: text("platforms_json").notNull(),
    customTopic: text("custom_topic"),
    targetCustomer: text("target_customer"),
    objective: text("objective"),
    idempotencyKey: text("idempotency_key"),
    jobId: text("job_id"),
    status: text("status", { enum: SCAN_STATUS_VALUES })
      .notNull()
      .default("running"),
    totalCollected: integer("total_collected").notNull().default(0),
    errorMessage: text("error_message"),
    scoringVersion: text("scoring_version").notNull().default("1.0.0"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(CURRENT_TIMESTAMP)`),
    updatedAt: text("updated_at"),
  },
  (table) => [
    index("scans_country_code_idx").on(table.countryCode),
    index("scans_created_at_idx").on(table.createdAt),
    index("scans_workspace_id_idx").on(table.workspaceId),
    index("scans_idempotency_key_idx").on(table.idempotencyKey),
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
    evidenceClass: text("evidence_class", { enum: ["A", "B", "C", "D", "E"] }).notNull(),
    themeSlug: text("theme_slug"),
    sourceTitle: text("source_title"),
    sourceUrl: text("source_url").notNull(),
    domainHost: text("domain_host").notNull(),
    publishedDate: text("published_date"),
    retrievedAt: text("retrieved_at"),
    sourceType: text("source_type", { enum: EVIDENCE_SOURCE_TYPES })
      .notNull()
      .default("observed_market_data"),
    verificationStatus: text("verification_status")
      .notNull()
      .default("public_url_verified"),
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
    evidenceClass: text("evidence_class", { enum: ["A", "B", "C", "D", "E"] }).notNull(),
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
      enum: ["waitlist", "pending_stripe", "paid_stripe", "simulated_deposit", "concierge_pilot"],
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

export const executionTrackers = sqliteTable(
  "execution_trackers",
  {
    id: text("id").primaryKey(),
    scanId: text("scan_id")
      .notNull()
      .references(() => scans.id, { onDelete: "cascade" }),
    candidateId: text("candidate_id")
      .notNull()
      .unique()
      .references(() => top5Candidates.id, { onDelete: "cascade" }),
    infraCostCents: integer("infra_cost_cents").notNull().default(0),
    adSpendCents: integer("ad_spend_cents").notNull().default(0),
    adClicks: integer("ad_clicks").notNull().default(0),
    usabilityUsersTested: integer("usability_users_tested").notNull().default(0),
    usabilityUsersPassed: integer("usability_users_passed").notNull().default(0),
    scopeLocked: integer("scope_locked", { mode: "boolean" }).notNull().default(false),
    euGdprHosted: integer("eu_gdpr_hosted", { mode: "boolean" }).notNull().default(false),
    privacyTosPublished: integer("privacy_tos_published", { mode: "boolean" })
      .notNull()
      .default(false),
    dataDeletionTested: integer("data_deletion_tested", { mode: "boolean" })
      .notNull()
      .default(false),
    nonAdvisoryDisclaimer: integer("non_advisory_disclaimer", { mode: "boolean" })
      .notNull()
      .default(true),
    telemetryInstrumented: integer("telemetry_instrumented", { mode: "boolean" })
      .notNull()
      .default(false),
    day7ActivationPct: integer("day7_activation_pct").notNull().default(0),
    medianTtfvHours: integer("median_ttfv_hours").notNull().default(0),
    day30RetentionPct: integer("day30_retention_pct").notNull().default(0),
    depositToPaidPct: integer("deposit_to_paid_pct").notNull().default(0),
    activePartnersCount: integer("active_partners_count").notNull().default(0),
    asoPageCvrPct: integer("aso_page_cvr_pct").notNull().default(0),
    asoTrialToPaidPct: integer("aso_trial_to_paid_pct").notNull().default(0),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(CURRENT_TIMESTAMP)`),
  },
  (table) => [
    index("execution_trackers_scan_idx").on(table.scanId),
    index("execution_trackers_candidate_idx").on(table.candidateId),
  ]
);

export const scanJobs = sqliteTable(
  "scan_jobs",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id").notNull().default("ws_default"),
    userId: text("user_id").notNull().default("workspace-owner"),
    idempotencyKey: text("idempotency_key"),
    status: text("status", { enum: SCAN_STATUS_VALUES })
      .notNull()
      .default("queued"),
    countryCodesJson: text("country_codes_json").notNull(),
    platformsJson: text("platforms_json").notNull(),
    customTopic: text("custom_topic"),
    targetCustomer: text("target_customer"),
    objective: text("objective"),
    totalCountries: integer("total_countries").notNull().default(1),
    completedCountries: integer("completed_countries").notNull().default(0),
    failedCountries: integer("failed_countries").notNull().default(0),
    errorSummary: text("error_summary"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(CURRENT_TIMESTAMP)`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(CURRENT_TIMESTAMP)`),
  },
  (table) => [
    index("scan_jobs_workspace_idx").on(table.workspaceId),
    index("scan_jobs_idempotency_idx").on(table.idempotencyKey),
    index("scan_jobs_created_at_idx").on(table.createdAt),
  ]
);

export const scanJobItems = sqliteTable(
  "scan_job_items",
  {
    id: text("id").primaryKey(),
    jobId: text("job_id")
      .notNull()
      .references(() => scanJobs.id, { onDelete: "cascade" }),
    countryCode: text("country_code").notNull(),
    countryName: text("country_name").notNull(),
    status: text("status", { enum: SCAN_STATUS_VALUES })
      .notNull()
      .default("queued"),
    scanId: text("scan_id"),
    attemptCount: integer("attempt_count").notNull().default(0),
    totalCollected: integer("total_collected").notNull().default(0),
    providerSummaryJson: text("provider_summary_json"),
    errorMessage: text("error_message"),
    startedAt: text("started_at"),
    completedAt: text("completed_at"),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(CURRENT_TIMESTAMP)`),
  },
  (table) => [
    index("scan_job_items_job_idx").on(table.jobId),
    index("scan_job_items_status_idx").on(table.status),
  ]
);

export const workspaceShares = sqliteTable(
  "workspace_shares",
  {
    id: text("id").primaryKey(),
    tokenHash: text("token_hash").notNull().unique(),
    scanId: text("scan_id")
      .notNull()
      .references(() => scans.id, { onDelete: "cascade" }),
    workspaceId: text("workspace_id").notNull().default("ws_default"),
    role: text("role", { enum: ["read_only_client", "researcher"] })
      .notNull()
      .default("read_only_client"),
    label: text("label"),
    expiresAt: text("expires_at").notNull(),
    revokedAt: text("revoked_at"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(CURRENT_TIMESTAMP)`),
  },
  (table) => [
    index("workspace_shares_scan_idx").on(table.scanId),
    index("workspace_shares_token_idx").on(table.tokenHash),
  ]
);

export const securityAuditEvents = sqliteTable(
  "security_audit_events",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id").notNull(),
    actorRole: text("actor_role").notNull(),
    action: text("action").notNull(),
    targetId: text("target_id"),
    metadataJson: text("metadata_json"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(CURRENT_TIMESTAMP)`),
  },
  (table) => [
    index("security_audit_workspace_idx").on(table.workspaceId),
    index("security_audit_created_idx").on(table.createdAt),
  ]
);

export const rateLimitBuckets = sqliteTable("rate_limit_buckets", {
  key: text("key").primaryKey(),
  windowStartMs: integer("window_start_ms").notNull(),
  count: integer("count").notNull().default(1),
});

/**
 * Zero-Cost Product Feasibility Gate (3-of-4 rule) per Top-5 candidate.
 * Auto signals come from free public APIs / harvested evidence; manual inputs are
 * user-entered verification figures (classified as user-entered assumptions).
 * Never alters the v1.0.0 deterministic scoring engine.
 */
export const feasibilityGates = sqliteTable(
  "feasibility_gates",
  {
    id: text("id").primaryKey(),
    candidateId: text("candidate_id")
      .notNull()
      .unique()
      .references(() => top5Candidates.id, { onDelete: "cascade" }),
    scanId: text("scan_id")
      .notNull()
      .references(() => scans.id, { onDelete: "cascade" }),
    workspaceId: text("workspace_id").notNull().default("ws_default"),
    platform: text("platform").notNull(),
    targetKeyword: text("target_keyword"),
    autoSignalsJson: text("auto_signals_json"),
    manualInputsJson: text("manual_inputs_json").notNull().default("{}"),
    gateResultJson: text("gate_result_json"),
    gateVersion: text("gate_version").notNull().default("1.0.0"),
    autoRefreshedAt: text("auto_refreshed_at"),
    updatedAt: text("updated_at").notNull(),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(CURRENT_TIMESTAMP)`),
  },
  (table) => [index("feasibility_gates_scan_idx").on(table.scanId)]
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
export type ExecutionTrackerRow = typeof executionTrackers.$inferSelect;
export type ScanJobRow = typeof scanJobs.$inferSelect;
export type ScanJobItemRow = typeof scanJobItems.$inferSelect;
export type WorkspaceShareRow = typeof workspaceShares.$inferSelect;
export type SecurityAuditEventRow = typeof securityAuditEvents.$inferSelect;
export type FeasibilityGateRow = typeof feasibilityGates.$inferSelect;
