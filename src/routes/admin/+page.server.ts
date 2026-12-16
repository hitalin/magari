import { and, desc, eq, gte, inArray, isNull, lt, sql } from "drizzle-orm";
import { dayKey } from "#lib/date.ts";
import { actors, botPosts, events, reports } from "#lib/server/db/schema.ts";
import { getChannel, xEnv } from "#lib/server/digest-send.ts";
import { ALERT_AFTER } from "#lib/server/import/alert.ts";
import { SOURCES } from "#lib/server/import/sources.ts";
import { listHidden } from "#lib/server/moderation.ts";
import type { PageServerLoad } from "./$types";

const DAY_MS = 86_400_000;

// 運営者かどうかは +layout.server.ts が確かめる
export const load: PageServerLoad = async ({ locals }) => {
	const db = locals.db;
	const now = new Date();
	const day = dayKey(now);
	const from = new Date(`${day}T00:00:00+09:00`);
	const [[open], hidden, failing, [today], channel, posts] = await Promise.all([
		db
			.select({ n: sql<number>`count(*)` })
			.from(reports)
			.where(isNull(reports.handledAt)),
		listHidden(db),
		// 予定表を続けて読めていない取り込み元
		db
			.select({
				handle: actors.handle,
				name: actors.name,
				fails: actors.calendarFails,
			})
			.from(actors)
			.where(
				and(
					gte(actors.calendarFails, ALERT_AFTER),
					inArray(
						actors.handle,
						SOURCES.map((s) => s.actor.handle),
					),
				),
			),
		db
			.select({ n: sql<number>`count(*)` })
			.from(events)
			.where(
				and(
					eq(events.status, "published"),
					isNull(events.hiddenAt),
					gte(events.startsAt, from),
					lt(events.startsAt, new Date(from.getTime() + DAY_MS)),
				),
			),
		getChannel(db),
		// いちばん新しい日の投稿
		db
			.select({ day: botPosts.day, state: botPosts.state })
			.from(botPosts)
			.where(eq(botPosts.channel, "x"))
			.orderBy(desc(botPosts.day))
			.limit(12),
	]);
	const last = posts.filter((p) => p.day === posts[0]?.day);
	return {
		openReports: open.n,
		hidden: hidden.length,
		failing,
		todayEvents: today.n,
		bot: {
			enabled: xEnv().X_POST_ENABLED === "1",
			connected: Boolean(channel?.accessToken),
			paused: channel?.paused ?? false,
			imagesOff: channel?.imagesOff ?? true,
			lastDay: posts[0]?.day ?? null,
			sent: last.filter((p) => p.state === "sent").length,
			// 送れたか分からない・出せなかった投稿。あれば見に行く
			trouble: last.filter((p) => p.state === "sending" || p.state === "failed")
				.length,
			today: posts[0]?.day === day,
		},
	};
};
