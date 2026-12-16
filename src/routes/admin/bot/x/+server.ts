import { env } from "cloudflare:workers";
import { error, redirect } from "@sveltejs/kit";
import { eq } from "drizzle-orm";
import { requireAdmin } from "#lib/server/admin.ts";
import { botChannels } from "#lib/server/db/schema.ts";
import { saveTokens, X_ACCOUNT, xEnv } from "#lib/server/digest-send.ts";
import { xApi } from "#lib/server/x-api.ts";
import type { RequestHandler } from "./$types";

// X の許可の画面からの戻り先。運営者が /admin/bot の「X をつなぐ」から始めたものだけを受ける
export const GET: RequestHandler = async ({ url, locals, cookies }) => {
	requireAdmin(locals);
	const [state, verifier] = (cookies.get("x_post_oauth") ?? "").split(".");
	cookies.delete("x_post_oauth", { path: "/admin/bot" });
	const code = url.searchParams.get("code");
	if (!code || !verifier || url.searchParams.get("state") !== state)
		error(400, "やり直してください");
	const { X_POST_CLIENT_ID: clientId, X_POST_CLIENT_SECRET: clientSecret } =
		xEnv();
	if (!clientId || !clientSecret) error(500, "X_POST_CLIENT_ID がありません");
	const api = xApi();
	const tokens = await api.exchange(
		{ clientId, clientSecret },
		{ code, verifier, redirectUri: `${env.PUBLIC_ORIGIN}/admin/bot/x` },
	);
	if (!tokens) error(502, "X からトークンを受け取れませんでした");
	// 別のアカウントでログインしたまま許可すると、そのアカウントで投稿してしまう
	const username = await api.me(tokens.accessToken);
	if (username?.toLowerCase() !== X_ACCOUNT)
		error(
			400,
			`@${X_ACCOUNT} ではないアカウント（${username ? `@${username}` : "不明"}）で許可されました。X を @${X_ACCOUNT} に切り替えて、やり直してください`,
		);
	await saveTokens(locals.db, tokens, new Date());
	await locals.db
		.update(botChannels)
		.set({ account: username })
		.where(eq(botChannels.channel, "x"));
	redirect(303, "/admin/bot");
};
