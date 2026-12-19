UPDATE `actors` SET `summary` = CASE WHEN `summary` IS NULL OR trim(`summary`) = '' THEN `body` ELSE `summary` || char(10) || char(10) || `body` END WHERE `body` IS NOT NULL AND trim(`body`) <> '';--> statement-breakpoint
ALTER TABLE `actors` DROP COLUMN `body`;
