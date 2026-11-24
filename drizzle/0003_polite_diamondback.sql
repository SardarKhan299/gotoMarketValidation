CREATE TABLE `validation_leads` (
	`id` text PRIMARY KEY NOT NULL,
	`validation_page_id` text NOT NULL,
	`slug` text NOT NULL,
	`email` text NOT NULL,
	`exposure_score` integer DEFAULT 0 NOT NULL,
	`deposit_cents` integer DEFAULT 0 NOT NULL,
	`stripe_session_id` text,
	`payment_status` text DEFAULT 'waitlist' NOT NULL,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
	FOREIGN KEY (`validation_page_id`) REFERENCES `validation_pages`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `validation_leads_page_idx` ON `validation_leads` (`validation_page_id`);--> statement-breakpoint
CREATE INDEX `validation_leads_slug_idx` ON `validation_leads` (`slug`);