ALTER TABLE `analytics_events` ADD `event_count` integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `analytics_events` ADD `country_code` text DEFAULT 'UNKNOWN' NOT NULL;--> statement-breakpoint
ALTER TABLE `analytics_events` ADD `device_type` text DEFAULT 'Desktop' NOT NULL;--> statement-breakpoint
ALTER TABLE `analytics_events` ADD `ui_lang` text DEFAULT 'en' NOT NULL;--> statement-breakpoint
ALTER TABLE `analytics_events` ADD `updated_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL;--> statement-breakpoint
CREATE INDEX `analytics_events_country_idx` ON `analytics_events` (`country_code`);--> statement-breakpoint
CREATE INDEX `analytics_events_updated_at_idx` ON `analytics_events` (`updated_at`);