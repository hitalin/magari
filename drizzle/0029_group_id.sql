ALTER TABLE `actors` ADD `group_id` text REFERENCES actors(id) ON DELETE set null;--> statement-breakpoint
CREATE INDEX `actors_group_idx` ON `actors` (`group_id`);