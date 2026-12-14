import { env } from "cloudflare:workers";
import { error, fail, redirect } from "@sveltejs/kit";
import { eq } from "drizzle-orm";
import { warmCard } from "#lib/server/card.ts";
import { events, urlCandidates } from "#lib/server/db/schema.ts";
import { listManagedActorIds, requireLogin } from "#lib/server/me.ts";
import { deleteMedia } from "#lib/server/media.ts";
import { putPostFlyer } from "#lib/server/post-flyer.ts";
import type { Actions, PageServerLoad } from "./$types";

// 写した会の告知の URL を差し替えられるのは、その会のハコの管理者と運営者だけ。
// 誰でも替えられると、他人の会に、関係のないポストや嫌がらせのポストを貼れてしまう
async function replaceable(locals: App.Locals, id: string) {
	// ハコを引き取っただけの人は、自分のページ（人）を持たない
	const session = requireLogin(locals, `/e/${id}/url`);
	const actor = locals.actor;
	const [ev] = await locals.db
		.select({
			title: events.title,
			source: events.source,
			spaceActorId: events.spaceActorId,
			url: events.url,
			urlOverride: events.urlOverride,
			coverKey: events.coverKey,
		})
		.from(events)
		.where(eq(events.id, id))
		.limit(1);
	// 本人の会とハコが載せた会の告知の URL は、編集画面で書く
	const source = ev?.source;
	if (!ev || !source) error(404, "その間は見つからないか、差し替えられません");
	const operator = !!env.ADMIN_HANDLE && actor?.handle === env.ADMIN_HANDLE;
	if (!operator) {
		const managed = await listManagedActorIds(
			locals.db,
			session.user.id,
			actor,
		);
		if (!ev.spaceActorId || !managed.includes(ev.spaceActorId))
			error(404, "その間は見つからないか、差し替えられません");
	}
	return { ...ev, source };
}

export const load: PageServerLoad = async ({ locals, params }) => {
	const ev = await replaceable(locals, params.id);
	return {
		id: params.id,
		title: ev.title,
		// 誰かが知らせてくれた告知のうち、機械では確かめられなかったもの
		candidates: (
			await locals.db
				.select({ url: urlCandidates.url })
				.from(urlCandidates)
				.where(eq(urlCandidates.eventId, params.id))
		).map((c) => c.url),
		// 予定表から拾った URL と、差し替えた URL
		imported: ev.url,
		override: ev.urlOverride,
	};
};

export const actions: Actions = {
	// 空で保存すると、予定表から拾った URL に戻る
	default: async ({ request, locals, params, url: here }) => {
		const ev = await replaceable(locals, params.id);
		const url = String((await request.formData()).get("url") ?? "").trim();
		if (url && !/^https?:\/\/\S+$/.test(url))
			return fail(400, {
				url,
				error: "告知の URL は http(s):// から始めてください",
			});
		// 差し替えた告知がポストなら、付いている画像をフライヤーにする。写した会のフライヤーは、いつも差し替えた告知のもの:
		// 替えれば替わり、戻せば外れる（主催に外してほしいと言われたら、告知の URL を戻せば画像も消える）。
		// 運営者が手で載せた会（/manual）のフライヤーは sources.ts のものなので、触らない
		const manual = ev.source.endsWith("/manual");
		const coverKey = manual
			? ev.coverKey
			: await putPostFlyer(env.MEDIA, env.IMAGES, params.id, url || null);
		await locals.db
			.update(events)
			// 空に戻したら、次の取り込みが予定表から拾った告知のフライヤーを写し直す
			.set({ urlOverride: url || null, coverKey, flyerUrl: null })
			.where(eq(events.id, params.id));
		// 決めたので、候補は片づける
		await locals.db
			.delete(urlCandidates)
			.where(eq(urlCandidates.eventId, params.id));
		if (ev.coverKey && ev.coverKey !== coverKey)
			await deleteMedia(env.MEDIA, ev.coverKey);
		warmCard(locals.db, params.id, here.origin);
		redirect(303, `/e/${params.id}`);
	},
};
