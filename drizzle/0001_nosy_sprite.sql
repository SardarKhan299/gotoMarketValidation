CREATE TABLE `analytics_events` (
	`id` text PRIMARY KEY NOT NULL,
	`session_id` text NOT NULL,
	`route` text NOT NULL,
	`section` text DEFAULT 'overview' NOT NULL,
	`event_type` text NOT NULL,
	`duration_seconds` integer DEFAULT 0 NOT NULL,
	`utm_source` text DEFAULT 'direct' NOT NULL,
	`utm_medium` text DEFAULT 'organic' NOT NULL,
	`utm_campaign` text DEFAULT 'none' NOT NULL,
	`utm_content` text,
	`referrer` text,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `analytics_events_session_idx` ON `analytics_events` (`session_id`);--> statement-breakpoint
CREATE INDEX `analytics_events_route_idx` ON `analytics_events` (`route`);--> statement-breakpoint
CREATE INDEX `analytics_events_campaign_idx` ON `analytics_events` (`utm_campaign`);--> statement-breakpoint
CREATE INDEX `analytics_events_created_at_idx` ON `analytics_events` (`created_at`);