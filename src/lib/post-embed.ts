// 告知の URL が X のポストか Misskey のノートなら、会のページに埋め込む。
// 埋め込むのは相手が用意している埋め込み用のページ（iframe）で、中身は写さない

export type PostEmbed = { kind: "x" | "misskey"; src: string };

// URL が指すポスト。X のポスト（番号）か、Misskey のノート（サーバーと ID）
export type Post =
	| { kind: "x"; id: string }
	| { kind: "misskey"; host: string; id: string };

export function parsePost(url: string | null): Post | null {
	if (!url) return null;
	let u: URL;
	try {
		u = new URL(url);
	} catch {
		return null;
	}
	if (u.protocol !== "https:") return null;
	const host = u.hostname.toLowerCase().replace(/^(www|m|mobile)\./, "");
	if (host === "x.com" || host === "twitter.com") {
		const id = u.pathname.match(
			/^\/[A-Za-z0-9_]{1,15}\/status\/(\d+)\/?$/,
		)?.[1];
		return id ? { kind: "x", id } : null;
	}
	// Misskey は任意のサーバー。ノートの URL の形（/notes/{id}）で見分ける。
	// 埋め込みに対応していないサーバーや、Misskey でないサイトなら、PostEmbed.svelte が出さない
	const id = u.pathname.match(/^\/notes\/([a-z0-9]{8,32})$/)?.[1];
	return id ? { kind: "misskey", host: u.host, id } : null;
}

// イベントカレンダー◱は暗い画面だけなので、埋め込みも暗いテーマで開く
export function postEmbed(url: string | null): PostEmbed | null {
	const post = parsePost(url);
	if (!post) return null;
	return post.kind === "x"
		? {
				kind: "x",
				src: `https://platform.twitter.com/embed/Tweet.html?id=${post.id}&dnt=true&lang=ja&theme=dark`,
			}
		: {
				kind: "misskey",
				src: `https://${post.host}/embed/notes/${post.id}?colorMode=dark`,
			};
}
