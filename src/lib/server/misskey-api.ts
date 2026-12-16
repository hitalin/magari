// Misskey の API を呼ぶ所。運営のアカウントでノートを出すのに使う。
// サーバーは運営者が /admin/bot で入れたもの（https の、名前で引けるホストだけ）
import type { Fetch } from "./x-api.ts";

const TIMEOUT_MS = 15_000;
// 掲載をやめた人のフォームの裏で走るので、短く切る
const REMOVE_TIMEOUT_MS = 5_000;

// sent: 出た / rejected: 出ていない（4xx） / unknown: 出たか分からない（5xx、時間切れ、通信の失敗）。unknown はやり直さない
export type NoteResult =
	| { outcome: "sent"; id: string }
	| { outcome: "rejected" | "unknown"; note: string };

// 入れられた字から、サーバーの名前を取り出す（URL のまま貼られても受ける）。IP やポート付きは受けない
export function misskeyHost(input: string): string | null {
	const host = input
		.trim()
		.toLowerCase()
		.replace(/^https?:\/\//, "")
		.split("/")[0];
	return /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(host)
		? host
		: null;
}

export function misskeyApi(fetchImpl: Fetch = fetch) {
	const call = (
		host: string,
		path: string,
		accessToken: string,
		body: object,
		ms = TIMEOUT_MS,
	) =>
		fetchImpl(`https://${host}/api/${path}`, {
			method: "POST",
			headers: {
				authorization: `Bearer ${accessToken}`,
				"content-type": "application/json",
				// Workers の fetch は User-Agent を付けない。付いていない要求を 403 で断るサーバーがある（yami.ski など）
				"user-agent": "magari.cc (+https://magari.cc/)",
			},
			body: JSON.stringify(body),
			signal: AbortSignal.timeout(ms),
		});
	const note = async (res: Response) =>
		`HTTP ${res.status} ${(await res.text()).slice(0, 300)}`;

	return {
		async me(
			host: string,
			accessToken: string,
		): Promise<{ username: string; isBot: boolean } | { error: string }> {
			try {
				const res = await call(host, "i", accessToken, {});
				if (!res.ok) return { error: await note(res) };
				const body = (await res.json()) as {
					username?: unknown;
					isBot?: unknown;
				};
				return typeof body.username === "string"
					? { username: body.username, isBot: body.isBot === true }
					: { error: "アカウントの ID が返ってきませんでした" };
			} catch (e) {
				return { error: String(e) };
			}
		},

		async post(
			host: string,
			accessToken: string,
			text: string,
			cw?: string,
		): Promise<NoteResult> {
			try {
				const res = await call(host, "notes/create", accessToken, {
					text,
					...(cw ? { cw } : {}),
					visibility: "public",
				});
				if (res.status >= 400 && res.status < 500)
					return { outcome: "rejected", note: await note(res) };
				if (!res.ok) return { outcome: "unknown", note: await note(res) };
				const body = (await res.json()) as {
					createdNote?: { id?: unknown };
				};
				return typeof body.createdNote?.id === "string"
					? { outcome: "sent", id: body.createdNote.id }
					: { outcome: "unknown", note: `HTTP ${res.status} ID が読めない` };
			} catch (e) {
				return { outcome: "unknown", note: String(e) };
			}
		},

		async remove(
			host: string,
			accessToken: string,
			noteId: string,
		): Promise<boolean> {
			try {
				const res = await call(
					host,
					"notes/delete",
					accessToken,
					{ noteId },
					REMOVE_TIMEOUT_MS,
				);
				return res.ok || (await res.text()).includes("NO_SUCH_NOTE");
			} catch {
				return false;
			}
		},
	};
}

export type MisskeyApi = ReturnType<typeof misskeyApi>;
