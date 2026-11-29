ALTER TABLE `actors` ADD `calendar_url` text;--> statement-breakpoint
-- いま sources.ts から写しているページに、同じ予定表を入れておく（これからは、この列を読んで写す）
UPDATE `actors` SET `calendar_url` = 'https://calendar.google.com/calendar/ical/jjl7dmes381n9kt27u225g6lr0%40group.calendar.google.com/public/basic.ics' WHERE `handle` = 'eden';--> statement-breakpoint
UPDATE `actors` SET `calendar_url` = 'https://calendar.google.com/calendar/ical/baredenkanda%40gmail.com/public/basic.ics' WHERE `handle` = 'eden_kanda';--> statement-breakpoint
UPDATE `actors` SET `calendar_url` = 'https://calendar.google.com/calendar/ical/ebe.nippori%40gmail.com/public/basic.ics' WHERE `handle` = 'eden_nippori';--> statement-breakpoint
UPDATE `actors` SET `calendar_url` = 'https://calendar.google.com/calendar/ical/eden.yokohama%40gmail.com/public/basic.ics' WHERE `handle` = 'eden_yokohama';--> statement-breakpoint
UPDATE `actors` SET `calendar_url` = 'https://calendar.google.com/calendar/ical/edenstoneee%40gmail.com/public/basic.ics' WHERE `handle` = 'eden_nagoya';--> statement-breakpoint
UPDATE `actors` SET `calendar_url` = 'https://calendar.google.com/calendar/ical/749335330c9086df78a7b71da0baa4ae4dd4e7968ee0b6b307e91743946be5d1%40group.calendar.google.com/public/basic.ics' WHERE `handle` = 'eden_kyoto';--> statement-breakpoint
UPDATE `actors` SET `calendar_url` = 'https://calendar.google.com/calendar/ical/baredennamba%40gmail.com/public/basic.ics' WHERE `handle` = 'eden_namba';--> statement-breakpoint
UPDATE `actors` SET `calendar_url` = 'https://freecalend.com/open/mem317765' WHERE `handle` = 'eden_kobe';--> statement-breakpoint
UPDATE `actors` SET `calendar_url` = 'https://calendar.google.com/calendar/ical/ebe.fukuoka%40gmail.com/public/basic.ics' WHERE `handle` = 'eden_fukuoka';--> statement-breakpoint
UPDATE `actors` SET `calendar_url` = 'https://calendar.google.com/calendar/ical/b0dafb1ab08dc20f4344a8ea5d3fd233cadddbce0f684797d6e3460373828a1b%40group.calendar.google.com/public/basic.ics' WHERE `handle` = 'waseda_akane';--> statement-breakpoint
UPDATE `actors` SET `calendar_url` = 'https://calendar.google.com/calendar/ical/oktoberklub1%40gmail.com/public/basic.ics' WHERE `handle` = 'oktoberklub';
