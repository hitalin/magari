ALTER TABLE `actors` ADD `poster_keys` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
UPDATE `actors` SET `poster_keys` = json_array(`poster_key`) WHERE `poster_key` IS NOT NULL;--> statement-breakpoint
ALTER TABLE `actors` DROP COLUMN `poster_key`;
