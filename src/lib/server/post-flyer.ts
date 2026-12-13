// 告知のポスト（X のポスト、Misskey のノート）に付いた画像を、会のフライヤーにする。
// 主催が自分の会に告知の URL を入れたとき、写した会の告知を差し替えたとき、予定表の説明に告知のポストが書かれていたときに呼ぶ。
// 取れなければ null。会は自動のビラのまま
import { parsePost } from "#lib/post-embed.ts";
import { checkFlyer, MAX_FLYER, putFlyer } from "./flyer-upload.ts";
import { imageSize } from "./media.ts";
import { remoteFile, remoteJson } from "./remote-fetch.ts";

const isRecord = (v: unknown): v is Record<string, unknown> =>
	typeof v === "object" && v !== null;

// Misskey の notes/show の応答から。閲覧注意の画像と、内容を畳んだ（CW）ノートの画像は使わない
export function misskeyNoteImage(note: unknown): string | null {
	if (!isRecord(note) || note.cw || !Array.isArray(note.files)) return null;
	for (const f of note.files) {
		if (
			isRecord(f) &&
			typeof f.type === "string" &&
			f.type.startsWith("image/") &&
			typeof f.url === "string"
		)
			return f.isSensitive ? null : f.url;
	}
	return null;
}

// X の埋め込みが使っている口（tweet-result）の応答から。公式の API ではないので、形が変われば null になる
export function xPostImage(tweet: unknown): string | null {
	if (
		!isRecord(tweet) ||
		tweet.possibly_sensitive ||
		!Array.isArray(tweet.mediaDetails)
	)
		return null;
	const photo = tweet.mediaDetails.find(
		(m) => isRecord(m) && m.type === "photo",
	);
	const url = isRecord(photo) ? photo.media_url_https : null;
	return typeof url === "string" &&
		url.startsWith("https://pbs.twimg.com/media/")
		? `${url}?name=large`
		: null;
}

// tweet-result が求める合言葉。X の埋め込み（react-tweet など）と同じ計算
const xToken = (id: string) =>
	((Number(id) / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, "");

async function postImageUrl(url: string): Promise<string | null> {
	const post = parsePost(url);
	if (!post) return null;
	if (post.kind === "x")
		return xPostImage(
			await remoteJson(
				`https://cdn.syndication.twimg.com/tweet-result?id=${post.id}&token=${xToken(post.id)}`,
				// 名乗らない要求は 400 で断られる（Workers の fetch は User-Agent を付けない）
				{ headers: { "user-agent": "magari.cc (+https://magari.cc/)" } },
			),
		);
	return misskeyNoteImage(
		await remoteJson(`https://${post.host}/api/notes/show`, {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({ noteId: post.id }),
		}),
	);
}

// 告知のポストの 1 枚目の画像を R2 に写し、フライヤーのキーを返す
export async function putPostFlyer(
	media: R2Bucket,
	images: ImagesBinding | undefined,
	eventId: string,
	url: string | null,
): Promise<string | null> {
	const image = url && (await postImageUrl(url));
	const file = image && (await remoteFile(image, MAX_FLYER));
	// 受け取るのは、手で上げるフライヤーと同じ種類まで
	if (!file || checkFlyer(file)) return null;
	return putFlyer(media, eventId, file, await imageSize(images, file));
}
