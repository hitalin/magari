ALTER TABLE `events` ADD `post_facts` text;--> statement-breakpoint
-- 告知のポストの本文から時刻と料金も読むようにしたので、これからの会の告知を、もう一度たずねる
UPDATE `events` SET `flyer_url` = NULL WHERE `source` IS NOT NULL AND `starts_at` > unixepoch() AND (`flyer_url` LIKE '%/status/%' OR `flyer_url` LIKE '%/notes/%');
