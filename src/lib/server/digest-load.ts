// 「きょうの会」に出す会を DB から読む。何を出すかの決まりは digest.ts
import { and, eq, gte, inArray, isNotNull, lt, sql } from "drizzle-orm";
import type { Db } from "./db/index.ts";
import { actors, events } from "./db/schema.ts";
import { type DigestRow, type Dropped, digestRows } from "./digest.ts";
import { notHidden } from "./events.ts";
import { ALERT_AFTER } from "./import/alert.ts";
import { SOURCES } from "./import/sources.ts";
import { listBlockedHandles, listBlockedTitles } from "./moderation.ts";
import { listOptOuts } from "./opt-out.ts";

const DAY_MS = 86_400_000;

export async function loadDigest(
	db: Db,
	day: string,
	now: Date,
): Promise<{ rows: DigestRow[]; dropped: Dropped[]; failing: string[] }> {
	const from = new Date(`${day}T00:00:00+09:00`);
	const [found, pages, blocked, titles, optOuts] = await Promise.all([
		db
			.select({
				id: events.id,
				title: events.title,
				description: events.description,
				url: sql<string | null>`coalesce(${events.urlOverride}, ${events.url})`,
				startsAt: events.startsAt,
				endsAt: events.endsAt,
				allDay: events.allDay,
				area: events.area,
				spaceName: actors.name,
				locationName: events.locationName,
				source: events.source,
				coverKey: events.coverKey,
				urlUnverified: events.urlUnverified,
			})
			.from(events)
			.leftJoin(actors, eq(events.spaceActorId, actors.id))
			.where(
				and(
					eq(events.status, "published"),
					eq(events.visibility, "public"),
					isNotNull(events.source),
					gte(events.startsAt, from),
					lt(events.startsAt, new Date(from.getTime() + DAY_MS)),
					notHidden(db),
				),
			)
			.limit(500),
		// 取り込み元のページ。予定表を続けて読めていないものを見分ける
		db
			.select({ handle: actors.handle, fails: actors.calendarFails })
			.from(actors)
			.where(
				inArray(
					actors.handle,
					SOURCES.map((s) => s.actor.handle),
				),
			),
		listBlockedHandles(db),
		listBlockedTitles(db),
		listOptOuts(db),
	]);
	const stopped = new Set(blocked.map((b) => b.handle));
	const failed = new Set(
		pages.filter((p) => p.fails >= ALERT_AFTER).map((p) => p.handle),
	);
	const sources = SOURCES.filter((s) => !stopped.has(s.actor.handle));
	const failing = sources.filter((s) => failed.has(s.actor.handle));
	return {
		...digestRows(found, {
			day,
			now,
			sourceIds: new Set(sources.map((s) => s.id)),
			failing: new Set(failing.map((s) => s.id)),
			optOuts,
			blockedTitles: titles.map((t) => t.phrase),
		}),
		failing: failing.map((s) => s.actor.name),
	};
}
