ALTER TABLE `actors` ADD `wall_closed` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `events` ADD `wall_closed` integer DEFAULT false NOT NULL;--> statement-breakpoint
-- 壁は、はじめから開いている形にする。前に開けてから閉じた壁（閉じるときの上塗りの印が残っている）だけ、閉じたままにする
UPDATE `actors` SET `wall_closed` = true WHERE `wall_open` = false AND EXISTS (SELECT 1 FROM `graffiti` WHERE `graffiti`.`wall` = 'a-' || `actors`.`id` AND `graffiti`.`d` = 'x');--> statement-breakpoint
UPDATE `events` SET `wall_closed` = true WHERE `wall_open` = false AND EXISTS (SELECT 1 FROM `graffiti` WHERE `graffiti`.`wall` = 'e-' || `events`.`id` AND `graffiti`.`d` = 'x');
