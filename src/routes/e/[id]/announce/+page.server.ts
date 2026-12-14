import { env } from "cloudflare:workers";
import { error, fail, redirect } from "@sveltejs/kit";
import { count, eq } from "drizzle-orm";
import { parsePost } from "#lib/post-embed.ts";
import { judgeAnnounce } from "#lib/server/announce.ts";
import { warmCard } from "#lib/server/card.ts";
import { actors, events, urlCandidates } from "#lib/server/db/schema.ts";
import { postFacts } from "#lib/server/import/normalize.ts";
import { deleteMedia } from "#lib/server/media.ts";
import { putImageFlyer, readPost } from "#lib/server/post-flyer.ts";
import type { Actions, PageServerLoad } from "./$types";

// 1 つの会に置いておく候補の数。越えたら受け取らない（見る人の手に余る）
const MAX_CANDIDATES = 3;
const DAY_MS = 86_400_000;

// 知らせを受け取るのは、予定表から写した、これからの会で、告知がまだポストでないもの。
// もうポストが載っている会と、ハコの管理者や運営者が告知を差し替えた会は、ここからは替えられない（穴を埋めるだけ）
async function open(db: App.Locals["db"], id: string) {
	const [ev] = await db
		.select({
			title: events.title,
			description: events.description,
			url: events.url,
			urlOverride: events.urlOverride,
			startsAt: events.startsAt,
			source: events.source,
			hiddenAt: events.hiddenAt,
			coverKey: events.coverKey,
			spaceX: actors.xHandle,
			spaceMisskey: actors.misskey,
		})
		.from(events)
		.leftJoin(actors, eq(actors.id, events.spaceActorId))
		.where(eq(events.id, id))
		.limit(1);
	if (
		!ev?.source ||
		ev.source.endsWith("/manual") ||
		ev.hiddenAt ||
		ev.urlOverride ||
		parsePost(ev.url) ||
		ev.startsAt.getTime() < Date.now() - DAY_MS
	)
		error(404, "その間は見つからないか、告知を受け付けていません");
	return ev;
}

export const load: PageServerLoad = async ({ locals, params }) => {
	const ev = await open(locals.db, params.id);
	return { id: params.id, title: ev.title };
};

export const actions: Actions = {
	default: async ({ request, locals, params, url: here, getClientAddress }) => {
		// 誰でも送れるので、同じ IP からは 1 分に 5 回まで。IP は保存しない
		const { success } = await env.ANNOUNCE_LIMIT.limit({
			key: getClientAddress(),
		});
		if (!success)
			return fail(429, {
				url: "",
				error: "少し休んでから、また送ってください",
			});
		const ev = await open(locals.db, params.id);
		const url = String((await request.formData()).get("url") ?? "").trim();
		if (!parsePost(url))
			return fail(400, {
				url,
				error: "X のポストか、Misskey のノートの URL を入れてください",
			});
		const post = await readPost(url);
		if (!post) return fail(400, { url, error: "そのポストを読めませんでした" });
		const verdict = judgeAnnounce(ev, post);
		if (verdict === "reject")
			return fail(400, { url, error: "閲覧注意のポストは載せられません" });

		if (verdict === "candidate") {
			const [{ n }] = await locals.db
				.select({ n: count() })
				.from(urlCandidates)
				.where(eq(urlCandidates.eventId, params.id));
			if (n < MAX_CANDIDATES)
				await locals.db
					.insert(urlCandidates)
					.values({ eventId: params.id, url })
					.onConflictDoNothing();
			return { held: true };
		}

		// 主催かハコのポストで、この会のことと確かめられた。告知にして、画像をフライヤーに、本文の時刻と料金を控える
		const coverKey = post.image
			? await putImageFlyer(env.MEDIA, env.IMAGES, params.id, post.image)
			: null;
		const facts = postFacts(post.text);
		await locals.db.batch([
			locals.db
				.update(events)
				.set({
					urlOverride: url,
					flyerUrl: url,
					postFacts: Object.keys(facts).length ? facts : null,
					...(coverKey ? { coverKey } : {}),
				})
				.where(eq(events.id, params.id)),
			locals.db
				.delete(urlCandidates)
				.where(eq(urlCandidates.eventId, params.id)),
		]);
		if (coverKey && ev.coverKey && ev.coverKey !== coverKey)
			await deleteMedia(env.MEDIA, ev.coverKey);
		warmCard(locals.db, params.id, here.origin);
		redirect(303, `/e/${params.id}`);
	},
};
