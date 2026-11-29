import { json } from "@sveltejs/kit";
import { CACHE_PUBLIC } from "#lib/server/cache.ts";
import { listOpenEvents } from "#lib/server/events.ts";
import type { RequestHandler } from "./$types";

// いま開いている会（始まっていて、まだ終わっていないもの）
export const GET: RequestHandler = async ({ locals }) =>
	json(await listOpenEvents(locals.db), {
		headers: { "cache-control": CACHE_PUBLIC },
	});
