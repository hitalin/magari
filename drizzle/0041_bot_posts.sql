CREATE TABLE `bot_channels` (
	`channel` text PRIMARY KEY NOT NULL,
	`access_token` text,
	`refresh_token` text,
	`expires_at` integer,
	`refreshing_until` integer,
	`paused` integer DEFAULT false NOT NULL,
	`images_off` integer DEFAULT true NOT NULL,
	`balance` real,
	`balance_day` text
);
--> statement-breakpoint
CREATE TABLE `bot_posts` (
	`channel` text NOT NULL,
	`day` text NOT NULL,
	`seq` integer NOT NULL,
	`text` text NOT NULL,
	`event_ids` text NOT NULL,
	`state` text NOT NULL,
	`post_id` text,
	PRIMARY KEY(`channel`, `day`, `seq`)
);
