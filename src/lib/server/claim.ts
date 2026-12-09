// 非公式のページを、店の X アカウントでログインした人がその場で引き取る。
// 照らす相手は、運営が sources.ts に控えた店の X の ID だけ（ページの X の欄は書いた人の自己申告なので使わない）。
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
