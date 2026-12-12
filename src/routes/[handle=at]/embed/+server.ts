import { error } from "@sveltejs/kit";
import { EMBED_CSP, embedHtml, parseEmbedOptions } from "#lib/embed.ts";
import { CACHE_PUBLIC } from "#lib/server/cache.ts";
import { getActorByHandle, listUpcomingEvents } from "#lib/server/events.ts";
import type { RequestHandler } from "./$types";

// そのページ（人・ハコ・団体）のこれからの間を、よそのサイトに貼れる 1 枚にする
export const GET: RequestHandler = async ({ locals, params, url }) => {
	const actor = await getActorByHandle(locals.db, params.handle);
	if (!actor) error(404, "見つかりません");
	const events = await listUpcomingEvents(locals.db, {
		actorId: actor.id,
		limit: 20,
	});
	return new Response(
		embedHtml(actor, events, url.origin, parseEmbedOptions(url.searchParams)),
		{
			headers: {
				"content-type": "text/html; charset=utf-8",
				"cache-control": CACHE_PUBLIC,
				"content-security-policy": EMBED_CSP,
			},
		},
	);
};
