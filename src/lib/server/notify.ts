import { env, waitUntil } from "cloudflare:workers";
import { and, eq, inArray, ne } from "drizzle-orm";
import { formatWhen } from "#lib/date.ts";
import { reach, type Visibility } from "#lib/visibility.ts";
import type { Db } from "./db/index.ts";
import {
	actorMembers,
	actors,
	events,
	pushSubscriptions,
} from "./db/schema.ts";
import { type PushTarget, sendPush, type Vapid } from "./push.ts";

// 通知（Web Push）で知らせる出来事。いまは 1 つだけ: 管理しているハコに、ほかの人が間を開けた。

// VAPID の鍵。公開鍵は wrangler.jsonc の vars、秘密鍵は secret（DEVELOPMENT.md）。どちらかが無ければ通知は動かない。
// 型の生成（wrangler types）には手元の .dev.vars の変数しか出ないので、ここで型を付ける
export function vapid(): Vapid | null {
	const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY } = env as {
		VAPID_PUBLIC_KEY?: string;
		VAPID_PRIVATE_KEY?: string;
	};
	if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) return null;
	return {
		publicKey: VAPID_PUBLIC_KEY,
		privateKey: VAPID_PRIVATE_KEY,
		subject: `${env.PUBLIC_ORIGIN}/contact`,
	};
}

// このブラウザを届け先にする。同じブラウザに別の人が入り直したら、届け先はその人に移る
export async function savePushSubscription(
	db: Db,
	userId: string,
	target: PushTarget,
): Promise<void> {
	const { endpoint, ...rest } = target;
	await db
		.insert(pushSubscriptions)
		.values({ ...target, userId })
		.onConflictDoUpdate({
			target: pushSubscriptions.endpoint,
			set: { ...rest, userId },
		});
}

export async function deletePushSubscription(
	db: Db,
	userId: string,
	endpoint: string,
): Promise<void> {
	await db
		.delete(pushSubscriptions)
		.where(
			and(
				eq(pushSubscriptions.endpoint, endpoint),
				eq(pushSubscriptions.userId, userId),
			),
		);
}

type Placed = {
	status: string;
	visibility: Visibility;
	spaceActorId: string | null;
	hiddenAt: Date | null;
};

// この保存で、ハコのページに新しく間が出たなら、そのハコの ID。before は保存の前（作ったときは null）。
// 直しただけ、中止から戻しただけの間は、新しい間ではないので null
export function openedSpace(
	before: Pick<Placed, "status" | "spaceActorId"> | null,
	after: Placed,
): string | null {
	if (after.status !== "published" || after.hiddenAt) return null;
	if (!after.spaceActorId || !reach(after.visibility).pages) return null;
	const fresh =
		!before ||
		before.status === "draft" ||
		before.spaceActorId !== after.spaceActorId;
	return fresh ? after.spaceActorId : null;
}

// 1 度に送る台数の上限（無料枠は 1 回の要求で外へ出せる通信が 50 まで）
const MAX_TARGETS = 40;

async function notifyOpened(
	db: Db,
	keys: Vapid,
	eventId: string,
	before: Pick<Placed, "status" | "spaceActorId"> | null,
	byUserId: string,
): Promise<void> {
	const [event] = await db
		.select()
		.from(events)
		.where(eq(events.id, eventId))
		.limit(1);
	const spaceId = event && openedSpace(before, event);
	if (!spaceId) return;
	// 開けた本人には送らない
	const targets = await db
		.select({
			endpoint: pushSubscriptions.endpoint,
			p256dh: pushSubscriptions.p256dh,
			auth: pushSubscriptions.auth,
			space: actors.name,
		})
		.from(actorMembers)
		.innerJoin(actors, eq(actors.id, actorMembers.actorId))
		.innerJoin(
			pushSubscriptions,
			eq(pushSubscriptions.userId, actorMembers.userId),
		)
		.where(
			and(eq(actorMembers.actorId, spaceId), ne(actorMembers.userId, byUserId)),
		)
		.limit(MAX_TARGETS);
	const results = await Promise.all(
		targets.map((t) =>
			sendPush(
				t,
				{
					title: `${t.space} に新しい間`,
					body: `${event.title}\n${formatWhen(event)}`,
					url: `/e/${event.id}`,
				},
				keys,
			),
		),
	);
	const gone = targets
		.filter((_, i) => results[i] === "gone")
		.map((t) => t.endpoint);
	if (gone.length)
		await db
			.delete(pushSubscriptions)
			.where(inArray(pushSubscriptions.endpoint, gone));
}

// 間を作った・直した直後に呼ぶ。ハコのページに新しく間が出たなら、そのハコの管理者に知らせる。返事は待たせない
export function notifySpace(
	db: Db,
	eventId: string,
	before: Pick<Placed, "status" | "spaceActorId"> | null,
	byUserId: string,
): void {
	const keys = vapid();
	if (!keys) return;
	waitUntil(
		notifyOpened(db, keys, eventId, before, byUserId).catch((e) =>
			console.error(`notify ${eventId}: ${e}`),
		),
	);
}
