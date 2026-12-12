import { error, json } from "@sveltejs/kit";
import { CACHE_PUBLIC } from "#lib/server/cache.ts";
import { listUpcomingEvents, tagId } from "#lib/server/events.ts";
import type { RequestHandler } from "./$types";

// 壁: これからの会（フライヤー画像が無い会は、自動のビラで貼る）。?group=handle でそのタグ（団体）の会だけ
export const GET: RequestHandler = async ({ locals, url }) => {
	const tag = url.searchParams.get("group");
	const groupId = tag ? await tagId(locals.db, tag) : null;
	if (tag && !groupId) error(404, "見つかりません");
	return json(
		await listUpcomingEvents(locals.db, {
			limit: 500,
			groupId: groupId ?? undefined,
		}),
		{ headers: { "cache-control": CACHE_PUBLIC } },
	);
};
