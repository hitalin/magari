// ハコ・団体のページの非公開と取り下げを、店の本人がその場で決める（/takedown/{handle}）。運営は挟まらない。
// 決められるのは、そのページの管理者か、運営が控えた店の X・Misskey でログインした人（引き取りと同じ確かめ）。
// 非公開: ページと、そこで開かれる会を出さない（hidden_at。運営の非表示と同じ効き方）。
// 取り下げ: それに加えて、予定表から写した会を消し、以後は予定表も読まない（blocked_handles）。どちらも本人が戻せる
import { and, eq, inArray, ne } from "drizzle-orm";
import type { Db } from "./db/index.ts";
import { actorMembers, actors, blockedHandles, events } from "./db/schema.ts";
import { SOURCES } from "./import/sources.ts";

export type Closed = "private" | "withdrawn";
export type CloseAction = "private" | "withdraw" | "reopen";

// 運営が非表示にしたページ（hidden_at があり、closed_by_self が無い）は、ここからは動かせない
export function canClose(
	page: { hiddenAt: Date | null; closedBySelf: Closed | null },
	action: CloseAction,
): boolean {
	if (action === "reopen") return page.closedBySelf !== null;
	if (!page.hiddenAt) return true;
	return action === "withdraw" && page.closedBySelf === "private";
}

// 本人が取り下げたときの、掲載拒否リストの控え書き。戻すときは、この控え書きの行だけを消す（運営が断ったものは残す）
const SELF_NOTE = "本人が取り下げ";

export async function closablePage(db: Db, handle: string) {
	const [page] = await db
		.select({
			id: actors.id,
			handle: actors.handle,
			name: actors.name,
			hiddenAt: actors.hiddenAt,
			closedBySelf: actors.closedBySelf,
		})
		.from(actors)
		.where(and(eq(actors.handle, handle), ne(actors.kind, "person")))
		.limit(1);
	return page ?? null;
}

export async function isManager(
	db: Db,
	actorId: string,
	userId: string,
): Promise<boolean> {
	const [row] = await db
		.select({ userId: actorMembers.userId })
		.from(actorMembers)
		.where(
			and(eq(actorMembers.actorId, actorId), eq(actorMembers.userId, userId)),
		)
		.limit(1);
	return row !== undefined;
}

export async function makePrivate(db: Db, id: string): Promise<void> {
	await db
		.update(actors)
		.set({ hiddenAt: new Date(), closedBySelf: "private" })
		.where(eq(actors.id, id));
}

// 取り下げる。予定表から写した会と、運営が手で書いた会を、済んだ会も含めて消す。
// 人が自分で載せた会は、その人のものなので消さない（ページが出ていないあいだは、一緒に隠れる）。
// 消した会を返す（呼んだ側が、R2 のフライヤーと共有カードを消す）
export async function withdraw(
	db: Db,
	page: { id: string; handle: string; hiddenAt: Date | null },
): Promise<{ id: string; coverKey: string | null }[]> {
	await db
		.insert(blockedHandles)
		.values({ handle: page.handle, note: SELF_NOTE })
		.onConflictDoNothing();
	await db
		.update(actors)
		.set({ hiddenAt: page.hiddenAt ?? new Date(), closedBySelf: "withdrawn" })
		.where(eq(actors.id, page.id));
	// 取り込み元の名前は run.ts の sourceOf と同じ
	const src =
		SOURCES.find((s) => s.actor.handle === page.handle)?.id ??
		`actor-${page.id}`;
	return db
		.delete(events)
		.where(inArray(events.source, [`${src}/main`, `${src}/manual`]))
		.returning({ id: events.id, coverKey: events.coverKey });
}

// 戻す。取り下げていたページの会は、次の取り込みで予定表から写し直される
export async function reopen(
	db: Db,
	page: { id: string; handle: string },
): Promise<void> {
	await db
		.update(actors)
		.set({ hiddenAt: null, closedBySelf: null })
		.where(eq(actors.id, page.id));
	await db
		.delete(blockedHandles)
		.where(
			and(
				eq(blockedHandles.handle, page.handle),
				eq(blockedHandles.note, SELF_NOTE),
			),
		);
}
