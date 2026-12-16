import { env } from "cloudflare:workers";
import { error, fail, redirect } from "@sveltejs/kit";
import { and, desc, eq } from "drizzle-orm";
import { botChannels, botPosts } from "#lib/server/db/schema.ts";
import { getChannel, X_ACCOUNT, xEnv } from "#lib/server/digest-send.ts";
import { authorizeUrl, xApi } from "#lib/server/x-api.ts";
import type { Actions, PageServerLoad } from "./$types";

// 運営者（ADMIN_HANDLE の本人）だけ。ほかの人には無いページに見せる
function requireAdmin(locals: App.Locals) {
	if (!env.ADMIN_HANDLE || locals.actor?.handle !== env.ADMIN_HANDLE)
		error(404, "見つかりません");
}

const base64url = (bytes: Uint8Array) =>
	btoa(String.fromCharCode(...bytes))
		.replaceAll("+", "-")
		.replaceAll("/", "_")
		.replace(/=+$/, "");

export const load: PageServerLoad = async ({ locals }) => {
	requireAdmin(locals);
	const { X_POST_ENABLED, X_POST_CLIENT_ID, X_POST_BEARER } = xEnv();
	const [channel, posts, balance] = await Promise.all([
		getChannel(locals.db),
		locals.db
			.select()
			.from(botPosts)
			.where(eq(botPosts.channel, "x"))
			.orderBy(desc(botPosts.day), botPosts.seq)
			.limit(40),
		X_POST_BEARER ? xApi().credits(X_POST_BEARER) : null,
	]);
	return {
		account: X_ACCOUNT,
		enabled: X_POST_ENABLED === "1",
		configured: Boolean(X_POST_CLIENT_ID),
		connected: Boolean(channel?.accessToken),
		paused: channel?.paused ?? false,
		imagesOff: channel?.imagesOff ?? true,
		balance,
		posts: posts.map(({ day, seq, text, state, postId }) => ({
			day,
			seq,
			text,
			state,
			postId,
		})),
	};
};

const set = (
	locals: App.Locals,
	values: Partial<typeof botChannels.$inferInsert>,
) =>
	locals.db.update(botChannels).set(values).where(eq(botChannels.channel, "x"));

export const actions: Actions = {
	// X の許可の画面へ送る。戻り先は /admin/bot/x
	connect: async ({ locals, cookies }) => {
		requireAdmin(locals);
		const clientId = xEnv().X_POST_CLIENT_ID;
		if (!clientId) return fail(400, { error: "X_POST_CLIENT_ID がありません" });
		const state = base64url(crypto.getRandomValues(new Uint8Array(16)));
		const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
		const challenge = base64url(
			new Uint8Array(
				await crypto.subtle.digest(
					"SHA-256",
					new TextEncoder().encode(verifier),
				),
			),
		);
		cookies.set("x_post_oauth", `${state}.${verifier}`, {
			path: "/admin/bot",
			httpOnly: true,
			secure: true,
			sameSite: "lax",
			maxAge: 600,
		});
		redirect(
			303,
			authorizeUrl({
				clientId,
				redirectUri: `${env.PUBLIC_ORIGIN}/admin/bot/x`,
				state,
				challenge,
			}),
		);
	},
	pause: async ({ locals }) => {
		requireAdmin(locals);
		await set(locals, { paused: true });
	},
	resume: async ({ locals }) => {
		requireAdmin(locals);
		await set(locals, { paused: false });
	},
	imagesOn: async ({ locals }) => {
		requireAdmin(locals);
		await set(locals, { imagesOff: false });
	},
	imagesOff: async ({ locals }) => {
		requireAdmin(locals);
		await set(locals, { imagesOff: true });
	},
	// 連携を切る。これまでの投稿は、もうここから消せなくなる
	disconnect: async ({ locals }) => {
		requireAdmin(locals);
		await set(locals, {
			accessToken: null,
			refreshToken: null,
			expiresAt: null,
		});
	},
	// 投稿を X から消す
	remove: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const at = and(
			eq(botPosts.channel, "x"),
			eq(botPosts.day, String(form.get("day") ?? "")),
			eq(botPosts.seq, Number(form.get("seq"))),
		);
		const [post] = await locals.db.select().from(botPosts).where(at).limit(1);
		const token = (await getChannel(locals.db))?.accessToken;
		if (!post?.postId || !token) return fail(400, { error: "消せません" });
		if (!(await xApi().remove(token, post.postId)))
			return fail(502, {
				error: "X で消せませんでした。少し待って、もう一度試してください",
			});
		await locals.db.update(botPosts).set({ state: "deleted" }).where(at);
	},
	// 送れたか分からないままの行を、X で出ていないと確かめて片づける
	settle: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		await locals.db
			.update(botPosts)
			.set({ state: "failed" })
			.where(
				and(
					eq(botPosts.channel, "x"),
					eq(botPosts.day, String(form.get("day") ?? "")),
					eq(botPosts.seq, Number(form.get("seq"))),
					eq(botPosts.state, "sending"),
				),
			);
	},
};
