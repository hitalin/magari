import { json } from "@sveltejs/kit";
import { CACHE_PUBLIC } from "#lib/server/cache.ts";
import { listTags } from "#lib/server/events.ts";
import type { RequestHandler } from "./$types";

// イベントの一覧に出すタグ（今から先の会が入っている団体）
export const GET: RequestHandler = async ({ locals }) =>
	json(await listTags(locals.db), {
		headers: { "cache-control": CACHE_PUBLIC },
	});
