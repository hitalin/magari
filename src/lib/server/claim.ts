// 非公式のページを、店の X か Misskey のアカウントでログインした人がその場で引き取る。
// 照らす相手は、運営が sources.ts に控えた店の X の ID と Misskey だけ（ページの X や Misskey の欄は書いた人の自己申告なので使わない）。
import { and, eq } from "drizzle-orm";
import type { Db } from "./db/index.ts";
import { account } from "./db/schema.ts";
import { SOURCES } from "./import/sources";

// handle のページを引き取れる X の ID（@ なし）。取り込み元でなければ null
export function claimX(handle: string): string | null {
	return SOURCES.find((s) => s.actor.handle === handle)?.actor.xHandle ?? null;
}

// username は、引き取りのときに X へ問い合わせて返ってきた ID
export function sameX(xHandle: string, username: unknown): boolean {
	return (
		typeof username === "string" &&
		username.toLowerCase() === xHandle.toLowerCase()
	);
}

// ログイン中の人がいまつないでいる X が @x かを、X に聞いて確かめる。通れば null、通らなければ画面に出す断り。
// ユーザーに覚えてある X の ID は本人が書き換えられるので使わない
export async function checkX(
	locals: App.Locals,
	request: Request,
	x: string,
): Promise<{ status: number; error: string } | null> {
	const accounts = await locals.auth.api.listUserAccounts({
		headers: request.headers,
	});
	const twitter = accounts.find((a) => a.providerId === "twitter");
	if (!twitter)
		return {
			status: 403,
			error: `X をつないでいません。「自分」のページで @${x} をつなぐか、@${x} でログインし直してください。`,
		};
	let username: unknown;
	try {
		const info = await locals.auth.api.accountInfo({
			query: { accountId: twitter.id },
			headers: request.headers,
		});
		username = (info?.data as { data?: { username?: unknown } })?.data
			?.username;
	} catch (e) {
		// X が応えない・トークンが切れている。下の「確かめられませんでした」へ
		console.error("claim: X に確かめられなかった", e);
	}
	if (typeof username !== "string")
		return {
			status: 502,
			error:
				"X に確かめられませんでした。X でログインし直してから、もう一度試してください。",
		};
	if (!sameX(x, username))
		return {
			status: 403,
			error: `いまつないでいる X は @${username} です。@${x} でログインし直してください。`,
		};
	return null;
}

// handle のページを引き取れる Misskey（"name@host"）。控えていなければ null
export function claimMisskey(handle: string): string | null {
	return SOURCES.find((s) => s.actor.handle === handle)?.actor.misskey ?? null;
}

// linked は、ログインでつないだ Misskey（account.accountId。小文字の "name@host"）
export function sameMisskey(misskey: string, linked: string[]): boolean {
	return linked.includes(misskey.toLowerCase());
}

// ログイン中の人が @misskey をつないでいるか。通れば null、通らなければ画面に出す断り。
// つないだ Misskey は MiAuth でサーバーに確かめて入れたもので、本人は書き換えられず、Misskey の ID は変えられない。
// なので X と違って、引き取りのたびには問い合わせない（トークンも持っていない）
export async function checkMisskey(
	db: Db,
	userId: string,
	misskey: string,
): Promise<{ status: number; error: string } | null> {
	const rows = await db
		.select({ accountId: account.accountId })
		.from(account)
		.where(and(eq(account.userId, userId), eq(account.providerId, "miauth")));
	return sameMisskey(
		misskey,
		rows.map((r) => r.accountId),
	)
		? null
		: {
				status: 403,
				error: `Misskey の @${misskey} をつないでいません。「自分」のページでつなぐか、@${misskey} でログインし直してください。`,
			};
}
