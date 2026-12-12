import { env } from "cloudflare:workers";
import { fail, redirect } from "@sveltejs/kit";
import { and, eq, isNull, sql } from "drizzle-orm";
import { eventClaimX } from "#lib/event-claim.ts";
import { checkX } from "#lib/server/claim.ts";
import { eventHosts, events } from "#lib/server/db/schema.ts";
import {
	claimEvent,
	ensureActor,
	firstPageDefaults,
	readFirstPage,
	requireLogin,
	setEventFlyer,
} from "#lib/server/me.ts";
import { putPostFlyer } from "#lib/server/post-flyer.ts";
import type { Actions, PageServerLoad } from "./$types";

// 引き取れるのは、店の予定表から写した、主催のいない会で、告知が X のアカウントのもの。
// ほかの会は会のページへ戻す（無い会はそこで 404）
async function claimable(locals: App.Locals, id: string) {
	const [event] = await locals.db
		.select({
			title: events.title,
			source: events.source,
			coverKey: events.coverKey,
			// 差し替えてあれば、そちらの告知の URL で照らす（人が選んだもののほうが確か）
			url: sql<string | null>`coalesce(${events.urlOverride}, ${events.url})`,
		})
		.from(events)
		.where(and(eq(events.id, id), isNull(events.hiddenAt)))
		.limit(1);
	const hosts = await locals.db
		.select({ actorId: eventHosts.actorId })
		.from(eventHosts)
		.where(eq(eventHosts.eventId, id));
	const x = event && eventClaimX({ ...event, hosts });
	if (!x) redirect(303, `/e/${id}`);
	return { x, title: event.title, url: event.url, coverKey: event.coverKey };
}

export const load: PageServerLoad = async ({ locals, params }) => {
	const { x, title, url } = await claimable(locals, params.id);
	return {
		x,
		title,
		url,
		id: params.id,
		loggedIn: !!locals.session,
		xEnabled: !!env.X_CLIENT_ID,
		// はじめての人は、自分のページの ID と名前もこの画面で決める
		first:
			locals.session && !locals.actor
				? await firstPageDefaults(locals.db, locals.session)
				: null,
	};
};

export const actions: Actions = {
	default: async ({ locals, params, request }) => {
		const { id } = params;
		requireLogin(locals, `/e/${id}/claim`);
		const form = await request.formData();
		const first = locals.actor ? null : readFirstPage(form);
		const { x, url, coverKey } = await claimable(locals, id);
		const no = await checkX(locals, request, x);
		if (no) return fail(no.status, { error: no.error, first });
		const me = await ensureActor(locals, form);
		if ("error" in me) return fail(400, { error: me.error, first });
		await claimEvent(locals.db, id, me.id);
		// 告知が本人のポストなら、付いている画像をフライヤーにする。
		// 告知の URL を差し替えたときのフライヤーがもう付いていれば、そのまま（同じポストの画像を写し直して、前のを R2 に残さない）
		if (!coverKey) {
			const key = await putPostFlyer(env.MEDIA, env.IMAGES, id, url);
			if (key) await setEventFlyer(locals.db, id, key);
		}
		redirect(303, `/e/${id}/edit`);
	},
};
