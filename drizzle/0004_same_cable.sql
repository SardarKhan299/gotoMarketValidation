CREATE TABLE `execution_trackers` (
	`id` text PRIMARY KEY NOT NULL,
	`scan_id` text NOT NULL,
	`candidate_id` text NOT NULL,
	`infra_cost_cents` integer DEFAULT 0 NOT NULL,
	`ad_spend_cents` integer DEFAULT 0 NOT NULL,
	`ad_clicks` integer DEFAULT 0 NOT NULL,
	`usability_users_tested` integer DEFAULT 0 NOT NULL,
	`usability_users_passed` integer DEFAULT 0 NOT NULL,
	`scope_locked` integer DEFAULT false NOT NULL,
	`eu_gdpr_hosted` integer DEFAULT false NOT NULL,
	`privacy_tos_published` integer DEFAULT false NOT NULL,
	`data_deletion_tested` integer DEFAULT false NOT NULL,
	`non_advisory_disclaimer` integer DEFAULT true NOT NULL,
	`telemetry_instrumented` integer DEFAULT false NOT NULL,
	`day7_activation_pct` integer DEFAULT 0 NOT NULL,
	`median_ttfv_hours` integer DEFAULT 0 NOT NULL,
	`day30_retention_pct` integer DEFAULT 0 NOT NULL,
	`deposit_to_paid_pct` integer DEFAULT 0 NOT NULL,
	`active_partners_count` integer DEFAULT 0 NOT NULL,
	`aso_page_cvr_pct` integer DEFAULT 0 NOT NULL,
	`aso_trial_to_paid_pct` integer DEFAULT 0 NOT NULL,
	`updated_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
	FOREIGN KEY (`scan_id`) REFERENCES `scans`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`candidate_id`) REFERENCES `top5_candidates`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `execution_trackers_candidate_id_unique` ON `execution_trackers` (`candidate_id`);--> statement-breakpoint
CREATE INDEX `execution_trackers_scan_idx` ON `execution_trackers` (`scan_id`);--> statement-breakpoint
CREATE INDEX `execution_trackers_candidate_idx` ON `execution_trackers` (`candidate_id`);