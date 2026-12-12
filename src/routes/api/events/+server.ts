import { error, json } from "@sveltejs/kit";
import { CACHE_PUBLIC } from "#lib/server/cache.ts";
import {
	getActorByHandle,
	listUpcomingEvents,
	tagId,
} from "#lib/server/events.ts";
import type { RequestHandler } from "./$types";

const MAX_RANGE_MS = 62 * 86_400_000;

// ?from=ISO&to=ISO で範囲指定（カレンダー用）。省略時は今から先。
// ?ongoing=1 を付けると、from より前に始まって、まだ続いている複数日の会も返す（カレンダーの升に出す）
// ?actor=handle を付けると、そのページ（ハコ・主催）の会だけ（ページのカレンダーで前の月を見るとき）
// ?group=handle を付けると、そのタグ（団体）の会だけ（一覧の絞り込み。一覧に出してよい会だけ）
export const GET: RequestHandler = async ({ locals, url }) => {
	const fromParam = url.searchParams.get("from");
	const toParam = url.searchParams.get("to");
	const from = fromParam ? new Date(fromParam) : undefined;
	const to = toParam ? new Date(toParam) : undefined;
	if (
		(from && Number.isNaN(from.getTime())) ||
		(to && Number.isNaN(to.getTime()))
	)
		error(400, "日付の形式が不正です");
	if (from && to && to.getTime() - from.getTime() > MAX_RANGE_MS)
		error(400, "範囲が広すぎます");

	const handle = url.searchParams.get("actor");
	const actor = handle ? await getActorByHandle(locals.db, handle) : null;
	if (handle && !actor) error(404, "見つかりません");
	const tag = url.searchParams.get("group");
	const groupId = tag ? await tagId(locals.db, tag) : null;
	if (tag && !groupId) error(404, "見つかりません");

	return json(
		await listUpcomingEvents(locals.db, {
			actorId: actor?.id,
			groupId: groupId ?? undefined,
			from,
			to,
			ongoing: url.searchParams.has("ongoing"),
			limit: 2000,
		}),
		{ headers: { "cache-control": CACHE_PUBLIC } },
	);
};
