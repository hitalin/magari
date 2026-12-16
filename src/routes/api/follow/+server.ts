import { json } from "@sveltejs/kit";
import { isNotNull } from "drizzle-orm";
import { CACHE_PUBLIC } from "#lib/server/cache.ts";
import { botChannels } from "#lib/server/db/schema.ts";
import { X_ACCOUNT } from "#lib/server/digest-send.ts";
import type { RequestHandler } from "./$types";

// 運営が /admin/bot でつないでいる、知らせを出すアカウント。トップと奥付の「フォローする」の行き先にする。
// つないでいない送り先は出さない（知らせの出ないアカウントへ案内しない）
export const GET: RequestHandler = async ({ locals }) => {
	const channels = await locals.db
		.select({
			channel: botChannels.channel,
			host: botChannels.host,
			account: botChannels.account,
		})
		.from(botChannels)
		.where(isNotNull(botChannels.accessToken));
	const x = channels.find((c) => c.channel === "x");
	const mk = channels.find((c) => c.channel === "misskey");
	return json(
		{
			// account を持つ前につないだ X は、いつものアカウント
			x: x && {
				account: x.account ?? X_ACCOUNT,
				url: `https://x.com/${x.account ?? X_ACCOUNT}`,
			},
			misskey:
				mk?.host && mk.account
					? {
							account: `${mk.account}@${mk.host}`,
							// ログインしていない人にプロフィールを見せないサーバーがある（yami.ski など）。
							// だれでも開ける misskey.io から、連合先のアカウントとして見せる
							url:
								mk.host === "misskey.io"
									? `https://misskey.io/@${mk.account}`
									: `https://misskey.io/@${mk.account}@${mk.host}`,
						}
					: undefined,
		},
		{ headers: { "cache-control": CACHE_PUBLIC } },
	);
};
