CREATE TABLE `mcp_servers` (
	`id` text PRIMARY KEY NOT NULL,
	`display_name` text NOT NULL,
	`url` text NOT NULL,
	`tool_prefix` text NOT NULL,
	`config` text DEFAULT '{}' NOT NULL,
	`needs_sign_in` integer DEFAULT false NOT NULL,
	`tools` text DEFAULT '[]' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
