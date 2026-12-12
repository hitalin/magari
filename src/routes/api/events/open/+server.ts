import { error, json } from "@sveltejs/kit";
import { CACHE_PUBLIC } from "#lib/server/cache.ts";
import { listOpenEvents, tagId } from "#lib/server/events.ts";
import type { RequestHandler } from "./$types";

// いま開いている会（始まっていて、まだ終わっていないもの）。?group=handle でそのタグ（団体）の会だけ
export const GET: RequestHandler = async ({ locals, url }) => {
	const tag = url.searchParams.get("group");
	const groupId = tag ? await tagId(locals.db, tag) : null;
	if (tag && !groupId) error(404, "見つかりません");
	return json(
		await listOpenEvents(locals.db, new Date(), groupId ?? undefined),
		{ headers: { "cache-control": CACHE_PUBLIC } },
	);
};
