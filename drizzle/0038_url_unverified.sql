ALTER TABLE `events` ADD `url_unverified` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `events` ADD `url_removals` integer DEFAULT 0 NOT NULL;