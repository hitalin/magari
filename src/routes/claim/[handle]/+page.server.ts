import { env } from "cloudflare:workers";
import { error, fail, redirect } from "@sveltejs/kit";
import { checkX, claimX } from "#lib/server/claim.ts";
import { getActorByHandle } from "#lib/server/events.ts";
import { requireLogin } from "#lib/server/me.ts";
import { claimPage } from "#lib/server/spaces.ts";
import type { Actions, PageServerLoad } from "./$types";

// 引き取れるのは、取り込み元のハコ・団体で、まだ管理者がいないページ
async function claimable(locals: App.Locals, handle: string) {
	const x = claimX(handle);
	const page = await getActorByHandle(locals.db, handle);
	if (!page) error(404, "見つかりません");
	if (page.hasManager) redirect(303, `/@${handle}`);
	// 店の X を控えていないページは、運営への連絡で引き取る
	if (!x) redirect(303, `/contact?kind=claim&about=@${handle}`);
	return { x, name: page.name };
}

export const load: PageServerLoad = async ({ locals, params }) => ({
	...(await claimable(locals, params.handle)),
	handle: params.handle,
	loggedIn: !!locals.session,
	xEnabled: !!env.X_CLIENT_ID,
});

export const actions: Actions = {
	default: async ({ locals, params, request }) => {
		const { handle } = params;
		// 自分のページ（人）は要らない。店の X でログインしていれば足りる
		const session = requireLogin(locals, `/claim/${handle}`);
		const { x } = await claimable(locals, handle);
		const no = await checkX(locals, request, x);
		if (no) return fail(no.status, { error: no.error });
		await claimPage(locals.db, handle, session.user.id);
		redirect(303, `/@${handle}/edit`);
	},
};
