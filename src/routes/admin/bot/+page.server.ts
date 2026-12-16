import { env } from "cloudflare:workers";
import { fail, redirect } from "@sveltejs/kit";
import { and, desc, eq } from "drizzle-orm";
import { dayKey } from "#lib/date.ts";
import { requireAdmin } from "#lib/server/admin.ts";
import { botChannels, botPosts } from "#lib/server/db/schema.ts";
import {
	type Channel,
	getChannel,
	removePost,
	sendDigest,
	sendMisskeyDigest,
	X_ACCOUNT,
	xEnv,
} from "#lib/server/digest-send.ts";
import { misskeyApi, misskeyHost } from "#lib/server/misskey-api.ts";
import { authorizeUrl, xApi } from "#lib/server/x-api.ts";
import type { Actions, PageServerLoad } from "./$types";

const base64url = (bytes: Uint8Array) =>
	btoa(String.fromCharCode(...bytes))
		.replaceAll("+", "-")
		.replaceAll("/", "_")
		.replace(/=+$/, "");

// フォームの channel。知らない値は X とみなす
const channelOf = (form: FormData): Channel =>
	form.get("channel") === "misskey" ? "misskey" : "x";

export const load: PageServerLoad = async ({ locals }) => {
	requireAdmin(locals);
	const { X_POST_ENABLED, X_POST_CLIENT_ID, X_POST_BEARER } = xEnv();
	const [x, misskey, posts, balance] = await Promise.all([
		getChannel(locals.db, "x"),
		getChannel(locals.db, "misskey"),
		locals.db
			.select()
			.from(botPosts)
			.orderBy(desc(botPosts.day), botPosts.channel, botPosts.seq)
			.limit(60),
		X_POST_BEARER ? xApi().credits(X_POST_BEARER) : null,
	]);
	const list = (channel: Channel) =>
		posts
			.filter((p) => p.channel === channel)
			.map(({ day, seq, text, state, postId }) => ({
				day,
				seq,
				text,
				state,
				postId,
			}));
	return {
		x: {
			account: X_ACCOUNT,
			enabled: X_POST_ENABLED === "1",
			configured: Boolean(X_POST_CLIENT_ID),
			connected: Boolean(x?.accessToken),
			paused: x?.paused ?? false,
			imagesOff: x?.imagesOff ?? true,
			balance,
			posts: list("x"),
		},
		misskey: {
			host: misskey?.host ?? null,
			account: misskey?.account ?? null,
			connected: Boolean(misskey?.accessToken),
			paused: misskey?.paused ?? false,
			posts: list("misskey"),
		},
	};
};

const set = (
	locals: App.Locals,
	channel: Channel,
	values: Partial<typeof botChannels.$inferInsert>,
) =>
	locals.db
		.update(botChannels)
		.set(values)
		.where(eq(botChannels.channel, channel));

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
			{ external: ["https://x.com"] },
		);
	},
	// Misskey をつなぐ。Misskey の設定で発行したアクセストークンを入れてもらい、アカウントを読めるかで確かめる
	connectMisskey: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const host = misskeyHost(String(form.get("host") ?? ""));
		const accessToken = String(form.get("token") ?? "").trim();
		if (!host || !accessToken)
			return fail(400, {
				error: "サーバー（misskey.io など）とアクセストークンを入れてください",
			});
		const me = await misskeyApi().me(host, accessToken);
		if ("error" in me)
			return fail(400, {
				error: `そのサーバーで、アクセストークンを確かめられませんでした。サーバーの名前と、トークンの権限（アカウントの情報を見る）を見直してください\n${host} の答え: ${me.error}`,
			});
		// 自動で投稿するアカウントは、bot の印を付ける決まり（misskey.io の利用規約）
		if (!me.isBot)
			return fail(400, {
				error: `@${me.username} に bot の印が付いていません。Misskey の設定 → プロフィール で「Botアカウントである」を入れてから、もう一度つないでください`,
			});
		const values = { host, account: me.username, accessToken };
		await locals.db
			.insert(botChannels)
			.values({ channel: "misskey", ...values })
			.onConflictDoUpdate({ target: botChannels.channel, set: values });
		return { result: `@${me.username}@${host} をつなぎました` };
	},
	// きょうの分を、いま投稿する（Cron の回と同じ処理。その日にもう走っていれば、何もしない）
	send: async ({ request, locals }) => {
		requireAdmin(locals);
		return channelOf(await request.formData()) === "misskey"
			? sendMisskeyDigest(locals.db)
			: sendDigest(locals.db);
	},
	// きょうの分をやり直せるようにする（試すとき用）。出した投稿を送り先から全部消せたときだけ、きょうの行を消す
	reset: async ({ request, locals }) => {
		requireAdmin(locals);
		const channel = channelOf(await request.formData());
		const today = and(
			eq(botPosts.channel, channel),
			eq(botPosts.day, dayKey(new Date())),
		);
		const posts = await locals.db.select().from(botPosts).where(today);
		if (posts.some((p) => p.state === "sending"))
			return fail(400, {
				error:
					"送れたか分からない投稿があります。送り先で確かめて、先に片づけてください",
			});
		for (const p of posts.filter((p) => p.state === "sent")) {
			if (!p.postId || !(await removePost(locals.db, channel, p.postId)))
				return fail(502, {
					error: `${p.seq + 1} 本目を消せませんでした。少し待って、もう一度試してください`,
				});
			await locals.db
				.update(botPosts)
				.set({ state: "deleted" })
				.where(and(today, eq(botPosts.seq, p.seq)));
		}
		await locals.db.delete(botPosts).where(today);
		return { result: "きょうの分を消しました。もう一度投稿できます" };
	},
	pause: async ({ request, locals }) => {
		requireAdmin(locals);
		await set(locals, channelOf(await request.formData()), { paused: true });
	},
	resume: async ({ request, locals }) => {
		requireAdmin(locals);
		await set(locals, channelOf(await request.formData()), { paused: false });
	},
	imagesOn: async ({ locals }) => {
		requireAdmin(locals);
		await set(locals, "x", { imagesOff: false });
	},
	imagesOff: async ({ locals }) => {
		requireAdmin(locals);
		await set(locals, "x", { imagesOff: true });
	},
	// 連携を切る。これまでの投稿は、もうここから消せなくなる
	disconnect: async ({ request, locals }) => {
		requireAdmin(locals);
		await set(locals, channelOf(await request.formData()), {
			accessToken: null,
			refreshToken: null,
			expiresAt: null,
		});
	},
	// 投稿を送り先から消す
	remove: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const channel = channelOf(form);
		const at = and(
			eq(botPosts.channel, channel),
			eq(botPosts.day, String(form.get("day") ?? "")),
			eq(botPosts.seq, Number(form.get("seq"))),
		);
		const [post] = await locals.db.select().from(botPosts).where(at).limit(1);
		if (!post?.postId) return fail(400, { error: "消せません" });
		if (!(await removePost(locals.db, channel, post.postId)))
			return fail(502, {
				error: "消せませんでした。少し待って、もう一度試してください",
			});
		await locals.db.update(botPosts).set({ state: "deleted" }).where(at);
	},
	// 送れたか分からないままの行を、送り先で出ていないと確かめて片づける
	settle: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		await locals.db
			.update(botPosts)
			.set({ state: "failed" })
			.where(
				and(
					eq(botPosts.channel, channelOf(form)),
					eq(botPosts.day, String(form.get("day") ?? "")),
					eq(botPosts.seq, Number(form.get("seq"))),
					eq(botPosts.state, "sending"),
				),
			);
	},
};
