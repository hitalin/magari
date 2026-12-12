ALTER TABLE `events` ADD `group_id` text REFERENCES actors(id) ON DELETE set null;--> statement-breakpoint
CREATE INDEX `events_group_idx` ON `events` (`group_id`,`starts_at`);