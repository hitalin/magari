// 告知の URL が X のポストか Misskey のノートなら、会のページに埋め込む。
// 埋め込むのは相手が用意している埋め込み用のページ（iframe）で、中身は写さない

export type PostEmbed = { kind: "x" | "misskey"; src: string };

export function postEmbed(url: string | null): PostEmbed | null {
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
		return id
			? {
					kind: "x",
					src: `https://platform.twitter.com/embed/Tweet.html?id=${id}&dnt=true&lang=ja`,
				}
			: null;
	}
	// Misskey は任意のサーバー。ノートの URL の形（/notes/{id}）で見分ける。
	// 埋め込みに対応していないサーバーや、Misskey でないサイトなら、PostEmbed.svelte が出さない
	const note = u.pathname.match(/^\/notes\/([a-z0-9]{8,32})$/)?.[1];
	return note
		? { kind: "misskey", src: `https://${u.host}/embed/notes/${note}` }
		: null;
}
