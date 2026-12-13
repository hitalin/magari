ALTER TABLE `actors` ADD `busy_days` text;--> statement-breakpoint
-- 引用したポストの写真もフライヤーにするようにしたので、前にたずねて写真の無かった会を、もう一度たずねる
UPDATE `events` SET `flyer_url` = NULL WHERE `source` IS NOT NULL AND `cover_key` IS NULL AND `flyer_url` IS NOT NULL;
