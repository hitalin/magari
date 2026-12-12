CREATE TABLE `views` (
	`kind` text NOT NULL,
	`target_id` text NOT NULL,
	`day` text NOT NULL,
	`count` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`kind`, `target_id`, `day`)
);
