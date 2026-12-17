// 告知のポスト（X のポスト、Misskey のノート）に付いた画像を、会のフライヤーにする。
// 主催が自分の会に告知の URL を入れたとき、写した会の告知を差し替えたとき、予定表の説明に告知のポストが書かれていたときに呼ぶ。
// 取れなければ null。会は自動のビラのまま
import { parsePost } from "#lib/post-embed.ts";
import { checkFlyer, MAX_FLYER, putFlyer } from "./flyer-upload.ts";
import { imageSize } from "./media.ts";
import { remoteFile, remoteJson } from "./remote-fetch.ts";

const isRecord = (v: unknown): v is Record<string, unknown> =>
	typeof v === "object" && v !== null;

// 1 つのポストから写す画像の数（X のポストに付けられる写真の数）
export const MAX_POST_FLYERS = 4;

// Misskey の notes/show の応答から、付いた順に。内容を畳んだ（CW）ノートの画像は使わない。
// 1 枚目が閲覧注意なら、どれも使わない。2 枚目からの閲覧注意は、その画像だけ外す
export function misskeyNoteImages(note: unknown): string[] {
	if (!isRecord(note) || note.cw || !Array.isArray(note.files)) return [];
	const images = note.files.filter(
		(f): f is Record<string, unknown> & { url: string } =>
			isRecord(f) &&
			typeof f.type === "string" &&
			f.type.startsWith("image/") &&
			typeof f.url === "string",
	);
	if (images[0]?.isSensitive) return [];
	return images
		.filter((f) => !f.isSensitive)
		.slice(0, MAX_POST_FLYERS)
		.map((f) => f.url);
}

// X の埋め込みが使っている口（tweet-result）の応答から、付いた順に。公式の API ではないので、形が変われば空になる
export function xPostImages(tweet: unknown): string[] {
	if (!isRecord(tweet) || tweet.possibly_sensitive) return [];
	const media = Array.isArray(tweet.mediaDetails) ? tweet.mediaDetails : [];
	const photos = media.filter((m) => isRecord(m) && m.type === "photo");
	// 「来週はこれ！」と告知を引用しただけのポストは、引用先の写真を使う
	if (!photos.length && isRecord(tweet.quoted_tweet))
		return xPostImages({ ...tweet.quoted_tweet, quoted_tweet: null });
	return photos
		.map((p) => p.media_url_https)
		.filter(
			(url): url is string =>
				typeof url === "string" &&
				url.startsWith("https://pbs.twimg.com/media/"),
		)
		.slice(0, MAX_POST_FLYERS)
		.map((url) => `${url}?name=large`);
}

// tweet-result が求める合言葉。X の埋め込み（react-tweet など）と同じ計算
const xToken = (id: string) =>
	((Number(id) / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, "");

// strict: 相手に届かなかったら投げる（「画像の無いポスト」と区別して、あとでたずね直すため。取り込みが使う）
async function postImageUrls(
	url: string,
	strict: boolean,
	// ポストの本文を渡す先（取り込みが、時刻と料金を読む。本文は残さない）。内容を畳んだ（CW）ノートは渡さない
	onText?: (text: string) => void,
	onJson?: (json: unknown) => void,
): Promise<string[]> {
	const post = parsePost(url);
	if (!post) return [];
	const got = (json: unknown) => {
		if (strict && json === null) throw new Error("ポストに届かない");
		onJson?.(json);
		if (isRecord(json) && typeof json.text === "string" && !json.cw)
			onText?.(json.text);
		return json;
	};
	if (post.kind === "x")
		return xPostImages(
			got(
				await remoteJson(
					`https://cdn.syndication.twimg.com/tweet-result?id=${post.id}&token=${xToken(post.id)}`,
					// 名乗らない要求は 400 で断られる（Workers の fetch は User-Agent を付けない）
					{ headers: { "user-agent": "magari.cc (+https://magari.cc/)" } },
				),
			),
		);
	return misskeyNoteImages(
		got(
			await remoteJson(`https://${post.host}/api/notes/show`, {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ noteId: post.id }),
			}),
		),
	);
}

// 誰でも知らせられる告知（/e/{id}/announce）を確かめるために読む、ポストの中身。残すのは判定の結果だけ
export type PostRead = {
	// 投稿した人。X は ID、Misskey は "name@host"
	author: string | null;
	text: string;
	// 引用した先（X だけ）
	quoted: { author: string | null; text: string } | null;
	images: string[];
	// 閲覧注意のポスト、内容を畳んだノート
	sensitive: boolean;
};

const str = (v: unknown) => (typeof v === "string" ? v : "");
const xAuthor = (tweet: Record<string, unknown>) =>
	(isRecord(tweet.user) && str(tweet.user.screen_name)) || null;

export function xPostRead(tweet: unknown): PostRead | null {
	if (!isRecord(tweet)) return null;
	const q = tweet.quoted_tweet;
	return {
		author: xAuthor(tweet),
		text: str(tweet.text),
		quoted: isRecord(q) ? { author: xAuthor(q), text: str(q.text) } : null,
		images: xPostImages(tweet),
		sensitive:
			!!tweet.possibly_sensitive || (isRecord(q) && !!q.possibly_sensitive),
	};
}

export function misskeyNoteRead(note: unknown, host: string): PostRead | null {
	if (!isRecord(note)) return null;
	const user = isRecord(note.user) ? note.user : {};
	const name = str(user.username);
	return {
		author: name ? `${name}@${str(user.host) || host}` : null,
		text: str(note.text),
		quoted: null,
		images: misskeyNoteImages(note),
		sensitive:
			!!note.cw ||
			(Array.isArray(note.files) &&
				note.files.some((f) => isRecord(f) && !!f.isSensitive)),
	};
}

// ポストを読む。届かなければ null
export async function readPost(url: string): Promise<PostRead | null> {
	const post = parsePost(url);
	if (!post) return null;
	const got: { read: PostRead | null } = { read: null };
	await postImageUrls(url, false, undefined, (json) => {
		got.read =
			post.kind === "x" ? xPostRead(json) : misskeyNoteRead(json, post.host);
	});
	return got.read;
}

// 読んだポストの画像を R2 に写し、フライヤーのキーを付いた順に返す（1 枚目が events.cover_key）。
// 2 枚目からのキーは、1 枚目の R2 の控えに書く（media.ts の moreFlyers）。
// 1 枚目を写せなければ、どれも写さない。2 枚目からは、写せた画像だけ
export async function putImageFlyers(
	media: R2Bucket,
	images: ImagesBinding | undefined,
	eventId: string,
	urls: string[],
	strict = false,
): Promise<string[]> {
	const [first, ...rest] = urls.slice(0, MAX_POST_FLYERS);
	const file = first ? await remoteFile(first, MAX_FLYER) : null;
	if (strict && first && !file) throw new Error("画像に届かない");
	// 受け取るのは、手で上げるフライヤーと同じ種類まで
	if (!file || checkFlyer(file)) return [];
	const more: string[] = [];
	for (const url of rest) {
		const f = await remoteFile(url, MAX_FLYER);
		if (f && !checkFlyer(f))
			more.push(await putFlyer(media, eventId, f, await imageSize(images, f)));
	}
	return [
		await putFlyer(media, eventId, file, await imageSize(images, file), more),
		...more,
	];
}

// 告知のポストの画像を R2 に写し、フライヤーのキーを付いた順に返す。写すのは max 枚まで
export async function putPostFlyers(
	media: R2Bucket,
	images: ImagesBinding | undefined,
	eventId: string,
	url: string | null,
	strict = false,
	onText?: (text: string) => void,
	max = MAX_POST_FLYERS,
): Promise<string[]> {
	const urls = url ? await postImageUrls(url, strict, onText) : [];
	return putImageFlyers(media, images, eventId, urls.slice(0, max), strict);
}

// 告知のポストの画像を R2 に写し、1 枚目のフライヤーのキーを返す（2 枚目からは 1 枚目に付いて回る）
export async function putPostFlyer(
	media: R2Bucket,
	images: ImagesBinding | undefined,
	eventId: string,
	url: string | null,
): Promise<string | null> {
	return (await putPostFlyers(media, images, eventId, url))[0] ?? null;
}
