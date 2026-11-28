CREATE TABLE `feasibility_gates` (
	`id` text PRIMARY KEY NOT NULL,
	`candidate_id` text NOT NULL,
	`scan_id` text NOT NULL,
	`workspace_id` text DEFAULT 'ws_default' NOT NULL,
	`platform` text NOT NULL,
	`target_keyword` text,
	`auto_signals_json` text,
	`manual_inputs_json` text DEFAULT '{}' NOT NULL,
	`gate_result_json` text,
	`gate_version` text DEFAULT '1.0.0' NOT NULL,
	`auto_refreshed_at` text,
	`updated_at` text NOT NULL,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
	FOREIGN KEY (`candidate_id`) REFERENCES `top5_candidates`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`scan_id`) REFERENCES `scans`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
CREATE UNIQUE INDEX `feasibility_gates_candidate_id_unique` ON `feasibility_gates` (`candidate_id`);--> statement-breakpoint
CREATE INDEX `feasibility_gates_scan_idx` ON `feasibility_gates` (`scan_id`);
