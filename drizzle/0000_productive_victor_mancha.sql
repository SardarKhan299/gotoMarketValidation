CREATE TABLE `competitor_audits` (
	`id` text PRIMARY KEY NOT NULL,
	`candidate_id` text NOT NULL,
	`incumbent_name` text NOT NULL,
	`platform` text NOT NULL,
	`pricing_model` text NOT NULL,
	`verified_weakness` text NOT NULL,
	`competitor_url` text NOT NULL,
	`review_source_url` text NOT NULL,
	FOREIGN KEY (`candidate_id`) REFERENCES `top5_candidates`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `competitor_audits_candidate_id_idx` ON `competitor_audits` (`candidate_id`);--> statement-breakpoint
CREATE TABLE `country_packs` (
	`code` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`language` text NOT NULL,
	`currency` text NOT NULL,
	`gl` text NOT NULL,
	`hl` text NOT NULL,
	`app_store_country_code` text NOT NULL,
	`subreddits_json` text NOT NULL,
	`complaint_and_forum_domains_json` text NOT NULL,
	`regulatory_domains_json` text NOT NULL,
	`macro_stats_domains_json` text NOT NULL,
	`competitor_intelligence_domains_json` text NOT NULL,
	`native_pain_queries_json` text NOT NULL,
	`top_ios_app_ids_json` text NOT NULL,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `evidence_items` (
	`id` text PRIMARY KEY NOT NULL,
	`scan_id` text NOT NULL,
	`evidence_code` text NOT NULL,
	`platform` text NOT NULL,
	`evidence_class` text NOT NULL,
	`theme_slug` text,
	`source_url` text NOT NULL,
	`domain_host` text NOT NULL,
	`published_date` text,
	`native_excerpt` text NOT NULL,
	`english_translation` text,
	`has_hard_forcing_event` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`scan_id`) REFERENCES `scans`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `evidence_items_scan_id_idx` ON `evidence_items` (`scan_id`);--> statement-breakpoint
CREATE INDEX `evidence_items_theme_slug_idx` ON `evidence_items` (`theme_slug`);--> statement-breakpoint
CREATE INDEX `evidence_items_class_idx` ON `evidence_items` (`evidence_class`);--> statement-breakpoint
CREATE TABLE `query_execution_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`scan_id` text NOT NULL,
	`platform` text NOT NULL,
	`evidence_class` text NOT NULL,
	`query_or_endpoint` text NOT NULL,
	`target_domain` text,
	`results_count` integer DEFAULT 0 NOT NULL,
	`executed_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
	FOREIGN KEY (`scan_id`) REFERENCES `scans`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `query_logs_scan_id_idx` ON `query_execution_logs` (`scan_id`);--> statement-breakpoint
CREATE TABLE `scans` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text DEFAULT 'default-user' NOT NULL,
	`country_code` text NOT NULL,
	`country_name` text NOT NULL,
	`platforms_json` text NOT NULL,
	`status` text DEFAULT 'running' NOT NULL,
	`total_collected` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `scans_country_code_idx` ON `scans` (`country_code`);--> statement-breakpoint
CREATE INDEX `scans_created_at_idx` ON `scans` (`created_at`);--> statement-breakpoint
CREATE TABLE `top5_candidates` (
	`id` text PRIMARY KEY NOT NULL,
	`scan_id` text NOT NULL,
	`rank` integer NOT NULL,
	`theme_slug` text NOT NULL,
	`problem_title` text NOT NULL,
	`platforms_json` text NOT NULL,
	`persona` text NOT NULL,
	`problem_scenario` text NOT NULL,
	`current_alternatives` text NOT NULL,
	`value_proposition` text NOT NULL,
	`pain_score` integer NOT NULL,
	`wtp_score` integer NOT NULL,
	`frequency_score` integer NOT NULL,
	`whitespace_score` integer NOT NULL,
	`organic_score` integer NOT NULL,
	`urgency_score` integer NOT NULL,
	`final_score` integer NOT NULL,
	`verdict` text NOT NULL,
	`kill_switches_json` text NOT NULL,
	`why_choose_json` text NOT NULL,
	`cited_urls_json` text NOT NULL,
	FOREIGN KEY (`scan_id`) REFERENCES `scans`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `top5_candidates_scan_id_idx` ON `top5_candidates` (`scan_id`);--> statement-breakpoint
CREATE INDEX `top5_candidates_rank_idx` ON `top5_candidates` (`rank`);--> statement-breakpoint
CREATE TABLE `validation_pages` (
	`id` text PRIMARY KEY NOT NULL,
	`candidate_id` text NOT NULL,
	`slug` text NOT NULL,
	`locale` text DEFAULT 'en' NOT NULL,
	`outreach_dm` text NOT NULL,
	`interview_script_json` text NOT NULL,
	`landing_copy_json` text NOT NULL,
	`calculator_questions_json` text NOT NULL,
	`deposit_cents` integer DEFAULT 1500 NOT NULL,
	`visitors_count` integer DEFAULT 0 NOT NULL,
	`signups_count` integer DEFAULT 0 NOT NULL,
	`deposits_count` integer DEFAULT 0 NOT NULL,
	`interviews_total` integer DEFAULT 0 NOT NULL,
	`interviews_confirmed` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`candidate_id`) REFERENCES `top5_candidates`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `validation_pages_slug_unique` ON `validation_pages` (`slug`);--> statement-breakpoint
CREATE INDEX `validation_pages_candidate_id_idx` ON `validation_pages` (`candidate_id`);--> statement-breakpoint
CREATE INDEX `validation_pages_slug_idx` ON `validation_pages` (`slug`);