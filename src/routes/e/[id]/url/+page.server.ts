import { env } from "cloudflare:workers";
import { error, fail, redirect } from "@sveltejs/kit";
import { eq } from "drizzle-orm";
import { events } from "#lib/server/db/schema.ts";
import { listManagedActorIds, requireActor } from "#lib/server/me.ts";
import type { Actions, PageServerLoad } from "./$types";

// 写した会の告知の URL を差し替えられるのは、その会のハコの管理者と運営者だけ。
// 誰でも替えられると、他人の会に、関係のないポストや嫌がらせのポストを貼れてしまう
async function replaceable(locals: App.Locals, id: string) {
	const { session, actor } = requireActor(locals, `/e/${id}/url`);
	const [ev] = await locals.db
		.select({
			title: events.title,
			source: events.source,
			spaceActorId: events.spaceActorId,
			url: events.url,
			urlOverride: events.urlOverride,
		})
		.from(events)
		.where(eq(events.id, id))
		.limit(1);
	// 本人の会とハコが載せた会の告知の URL は、編集画面で書く
	if (!ev?.source) error(404, "その間は見つからないか、差し替えられません");
	const operator = !!env.ADMIN_HANDLE && actor.handle === env.ADMIN_HANDLE;
	if (!operator) {
		const managed = await listManagedActorIds(
			locals.db,
			session.user.id,
			actor,
		);
		if (!ev.spaceActorId || !managed.includes(ev.spaceActorId))
			error(404, "その間は見つからないか、差し替えられません");
	}
	return ev;
}

export const load: PageServerLoad = async ({ locals, params }) => {
	const ev = await replaceable(locals, params.id);
	return {
		id: params.id,
		title: ev.title,
		// 予定表から拾った URL と、差し替えた URL
		imported: ev.url,
		override: ev.urlOverride,
	};
};

export const actions: Actions = {
	// 空で保存すると、予定表から拾った URL に戻る
	default: async ({ request, locals, params }) => {
		await replaceable(locals, params.id);
		const url = String((await request.formData()).get("url") ?? "").trim();
		if (url && !/^https?:\/\/\S+$/.test(url))
			return fail(400, {
				url,
				error: "告知の URL は http(s):// から始めてください",
			});
		await locals.db
			.update(events)
			.set({ urlOverride: url || null })
			.where(eq(events.id, params.id));
		redirect(303, `/e/${params.id}`);
	},
};
