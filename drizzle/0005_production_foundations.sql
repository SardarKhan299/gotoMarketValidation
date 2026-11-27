ALTER TABLE `scans` ADD COLUMN `workspace_id` text DEFAULT 'ws_default' NOT NULL;--> statement-breakpoint
ALTER TABLE `scans` ADD COLUMN `custom_topic` text;--> statement-breakpoint
ALTER TABLE `scans` ADD COLUMN `target_customer` text;--> statement-breakpoint
ALTER TABLE `scans` ADD COLUMN `objective` text;--> statement-breakpoint
ALTER TABLE `scans` ADD COLUMN `idempotency_key` text;--> statement-breakpoint
ALTER TABLE `scans` ADD COLUMN `job_id` text;--> statement-breakpoint
ALTER TABLE `scans` ADD COLUMN `error_message` text;--> statement-breakpoint
ALTER TABLE `scans` ADD COLUMN `scoring_version` text DEFAULT '1.0.0' NOT NULL;--> statement-breakpoint
ALTER TABLE `scans` ADD COLUMN `updated_at` text;--> statement-breakpoint
CREATE INDEX `scans_workspace_id_idx` ON `scans` (`workspace_id`);--> statement-breakpoint
CREATE INDEX `scans_idempotency_key_idx` ON `scans` (`idempotency_key`);--> statement-breakpoint
ALTER TABLE `evidence_items` ADD COLUMN `source_title` text;--> statement-breakpoint
ALTER TABLE `evidence_items` ADD COLUMN `retrieved_at` text;--> statement-breakpoint
ALTER TABLE `evidence_items` ADD COLUMN `source_type` text DEFAULT 'observed_market_data' NOT NULL;--> statement-breakpoint
ALTER TABLE `evidence_items` ADD COLUMN `verification_status` text DEFAULT 'public_url_verified' NOT NULL;--> statement-breakpoint
CREATE TABLE `scan_jobs` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text DEFAULT 'ws_default' NOT NULL,
	`user_id` text DEFAULT 'workspace-owner' NOT NULL,
	`idempotency_key` text,
	`status` text DEFAULT 'queued' NOT NULL,
	`country_codes_json` text NOT NULL,
	`platforms_json` text NOT NULL,
	`custom_topic` text,
	`target_customer` text,
	`objective` text,
	`total_countries` integer DEFAULT 1 NOT NULL,
	`completed_countries` integer DEFAULT 0 NOT NULL,
	`failed_countries` integer DEFAULT 0 NOT NULL,
	`error_summary` text,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
	`updated_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL
);--> statement-breakpoint
CREATE INDEX `scan_jobs_workspace_idx` ON `scan_jobs` (`workspace_id`);--> statement-breakpoint
CREATE INDEX `scan_jobs_idempotency_idx` ON `scan_jobs` (`idempotency_key`);--> statement-breakpoint
CREATE INDEX `scan_jobs_created_at_idx` ON `scan_jobs` (`created_at`);--> statement-breakpoint
CREATE TABLE `scan_job_items` (
	`id` text PRIMARY KEY NOT NULL,
	`job_id` text NOT NULL,
	`country_code` text NOT NULL,
	`country_name` text NOT NULL,
	`status` text DEFAULT 'queued' NOT NULL,
	`scan_id` text,
	`attempt_count` integer DEFAULT 0 NOT NULL,
	`total_collected` integer DEFAULT 0 NOT NULL,
	`provider_summary_json` text,
	`error_message` text,
	`started_at` text,
	`completed_at` text,
	`updated_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
	FOREIGN KEY (`job_id`) REFERENCES `scan_jobs`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
CREATE INDEX `scan_job_items_job_idx` ON `scan_job_items` (`job_id`);--> statement-breakpoint
CREATE INDEX `scan_job_items_status_idx` ON `scan_job_items` (`status`);--> statement-breakpoint
CREATE TABLE `workspace_shares` (
	`id` text PRIMARY KEY NOT NULL,
	`token_hash` text NOT NULL,
	`scan_id` text NOT NULL,
	`workspace_id` text DEFAULT 'ws_default' NOT NULL,
	`role` text DEFAULT 'read_only_client' NOT NULL,
	`label` text,
	`expires_at` text NOT NULL,
	`revoked_at` text,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
	FOREIGN KEY (`scan_id`) REFERENCES `scans`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
CREATE UNIQUE INDEX `workspace_shares_token_hash_unique` ON `workspace_shares` (`token_hash`);--> statement-breakpoint
CREATE INDEX `workspace_shares_scan_idx` ON `workspace_shares` (`scan_id`);--> statement-breakpoint
CREATE INDEX `workspace_shares_token_idx` ON `workspace_shares` (`token_hash`);--> statement-breakpoint
CREATE TABLE `security_audit_events` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`actor_role` text NOT NULL,
	`action` text NOT NULL,
	`target_id` text,
	`metadata_json` text,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL
);--> statement-breakpoint
CREATE INDEX `security_audit_workspace_idx` ON `security_audit_events` (`workspace_id`);--> statement-breakpoint
CREATE INDEX `security_audit_created_idx` ON `security_audit_events` (`created_at`);--> statement-breakpoint
CREATE TABLE `rate_limit_buckets` (
	`key` text PRIMARY KEY NOT NULL,
	`window_start_ms` integer NOT NULL,
	`count` integer DEFAULT 1 NOT NULL
);
