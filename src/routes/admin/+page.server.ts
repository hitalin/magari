import { and, desc, eq, gte, inArray, isNull, lt, sql } from "drizzle-orm";
import { dayKey } from "#lib/date.ts";
import {
	actors,
	blockedTitles,
	botPosts,
	events,
	hostOptOuts,
	reports,
	user,
	views,
} from "#lib/server/db/schema.ts";
import { getChannel, xEnv } from "#lib/server/digest-send.ts";
import { ALERT_AFTER } from "#lib/server/import/alert.ts";
import { SOURCES } from "#lib/server/import/sources.ts";
import { listHidden } from "#lib/server/moderation.ts";
import type { PageServerLoad } from "./$types";

const DAY_MS = 86_400_000;
const DAYS = 7;
const count = sql<number>`count(*)`;

// 運営者かどうかは +layout.server.ts が確かめる
export const load: PageServerLoad = async ({ locals }) => {
	const db = locals.db;
	const now = new Date();
	const day = dayKey(now);
	const from = new Date(`${day}T00:00:00+09:00`);
	// きょうから 7 日と、きょうまでの 7 日（JST の日付）
	const ahead = Array.from({ length: DAYS }, (_, i) =>
		dayKey(new Date(from.getTime() + i * DAY_MS)),
	);
	const back = Array.from({ length: DAYS }, (_, i) =>
		dayKey(new Date(from.getTime() - (DAYS - 1 - i) * DAY_MS)),
	);
	const [
		open,
		hidden,
		failing,
		coming,
		seen,
		[people],
		[joined],
		pages,
		[optOuts],
		[phrases],
		channel,
		misskey,
		posts,
	] = await Promise.all([
		db
			.select({
				id: reports.id,
				kind: reports.kind,
				about: reports.about,
				createdAt: reports.createdAt,
			})
			.from(reports)
			.where(isNull(reports.handledAt))
			.orderBy(desc(reports.createdAt)),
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
		// この先 7 日に始まる会。写したものか、人が載せたものか
		db
			.select({ startsAt: events.startsAt, source: events.source })
			.from(events)
			.where(
				and(
					eq(events.status, "published"),
					isNull(events.hiddenAt),
					gte(events.startsAt, from),
					lt(events.startsAt, new Date(from.getTime() + DAYS * DAY_MS)),
				),
			),
		db
			.select({ day: views.day, n: sql<number>`sum(${views.count})` })
			.from(views)
			.where(gte(views.day, back[0]))
			.groupBy(views.day),
		db.select({ n: count }).from(user),
		db
			.select({ n: count })
			.from(user)
			.where(gte(user.createdAt, new Date(now.getTime() - DAYS * DAY_MS))),
		db
			.select({ kind: actors.kind, n: count })
			.from(actors)
			.groupBy(actors.kind),
		db.select({ n: count }).from(hostOptOuts),
		db.select({ n: count }).from(blockedTitles),
		getChannel(db),
		getChannel(db, "misskey"),
		// いちばん新しい日の投稿
		db
			.select({ day: botPosts.day, state: botPosts.state })
			.from(botPosts)
			.where(eq(botPosts.channel, "x"))
			.orderBy(desc(botPosts.day))
			.limit(12),
	]);
	const last = posts.filter((p) => p.day === posts[0]?.day);
	const byDay = (d: string) => coming.filter((e) => dayKey(e.startsAt) === d);
	const kinds = Object.fromEntries(pages.map((p) => [p.kind, p.n]));
	return {
		openReports: open.length,
		latestReports: open.slice(0, 3),
		hidden: hidden.length,
		optOuts: optOuts.n,
		blockedTitles: phrases.n,
		failing,
		sources: SOURCES.filter((s) => s.calendar).length,
		coming: ahead.map((d) => ({
			day: d,
			n: byDay(d).length,
			byPeople: byDay(d).filter((e) => !e.source).length,
		})),
		seen: back.map((d) => ({
			day: d,
			n: seen.find((v) => v.day === d)?.n ?? 0,
		})),
		people: people.n,
		joined: joined.n,
		spaces: kinds.space ?? 0,
		groups: kinds.group ?? 0,
		bot: {
			misskey: !misskey?.accessToken
				? "つないでいません"
				: misskey.paused
					? "止めています"
					: "動いています",
			enabled: xEnv().X_POST_ENABLED === "1",
			connected: Boolean(channel?.accessToken),
			paused: channel?.paused ?? false,
			imagesOff: channel?.imagesOff ?? true,
			// 最後に走ったときの残高（ドル）
			balance: channel?.balance ?? null,
			lastDay: posts[0]?.day ?? null,
			sent: last.filter((p) => p.state === "sent").length,
			// 送れたか分からない・出せなかった投稿。あれば見に行く
			trouble: last.filter((p) => p.state === "sending" || p.state === "failed")
				.length,
			today: posts[0]?.day === day,
		},
	};
};
