import { and, eq, gte, inArray, or, sql } from "drizzle-orm";
import { dayKey } from "#lib/date.ts";
import { sumViews, type ViewTarget } from "#lib/views.ts";
import type { Db } from "./db/index.ts";
import { actors, eventHosts, events, views } from "./db/schema.ts";

const DAY_MS = 86_400_000;

// 1 回ぶんを今日（JST）の行に足す。無いページ・会は数えない
export async function countView(db: Db, target: ViewTarget): Promise<void> {
	const [found] =
		target.kind === "actor"
			? await db
					.select({ id: actors.id })
					.from(actors)
					.where(eq(actors.handle, target.key))
					.limit(1)
			: await db
					.select({ id: events.id })
					.from(events)
					.where(eq(events.id, target.key))
					.limit(1);
	if (!found) return;
	await db
		.insert(views)
		.values({
			kind: target.kind,
			targetId: found.id,
			day: dayKey(new Date()),
			count: 1,
		})
		.onConflictDoUpdate({
			target: [views.kind, views.targetId, views.day],
			set: { count: sql`${views.count} + 1` },
		});
}

// 編集画面で管理者に見せる数。ページそのものと、そこで開かれる（そこが主催の）会のページ
export async function viewTotals(db: Db, actorId: string, now = new Date()) {
	const from = dayKey(new Date(now.getTime() - 29 * DAY_MS));
	const [page, held] = await Promise.all([
		db
			.select({ day: views.day, count: views.count })
			.from(views)
			.where(
				and(
					eq(views.kind, "actor"),
					eq(views.targetId, actorId),
					gte(views.day, from),
				),
			),
		db
			.select({ day: views.day, count: views.count })
			.from(views)
			.where(
				and(
					eq(views.kind, "event"),
					gte(views.day, from),
					inArray(
						views.targetId,
						db
							.select({ id: events.id })
							.from(events)
							.where(
								or(
									eq(events.spaceActorId, actorId),
									inArray(
										events.id,
										db
											.select({ id: eventHosts.eventId })
											.from(eventHosts)
											.where(eq(eventHosts.actorId, actorId)),
									),
								),
							),
					),
				),
			),
	]);
	return { page: sumViews(page, now), events: sumViews(held, now) };
}
