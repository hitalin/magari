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
	if (!isRecord(tweet) || tweet.possibly_sensitive) return null;
	const media = Array.isArray(tweet.mediaDetails) ? tweet.mediaDetails : [];
	const photo = media.find((m) => isRecord(m) && m.type === "photo");
	// 「来週はこれ！」と告知を引用しただけのポストは、引用先の写真を使う
	if (!photo && isRecord(tweet.quoted_tweet))
		return xPostImage({ ...tweet.quoted_tweet, quoted_tweet: null });
	const url = isRecord(photo) ? photo.media_url_https : null;
	return typeof url === "string" &&
		url.startsWith("https://pbs.twimg.com/media/")
		? `${url}?name=large`
		: null;
}

// tweet-result が求める合言葉。X の埋め込み（react-tweet など）と同じ計算
const xToken = (id: string) =>
	((Number(id) / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, "");

// strict: 相手に届かなかったら投げる（「画像の無いポスト」と区別して、あとでたずね直すため。取り込みが使う）
async function postImageUrl(
	url: string,
	strict: boolean,
	// ポストの本文を渡す先（取り込みが、時刻と料金を読む。本文は残さない）。内容を畳んだ（CW）ノートは渡さない
	onText?: (text: string) => void,
): Promise<string | null> {
	const post = parsePost(url);
	if (!post) return null;
	const got = (json: unknown) => {
		if (strict && json === null) throw new Error("ポストに届かない");
		if (isRecord(json) && typeof json.text === "string" && !json.cw)
			onText?.(json.text);
		return json;
	};
	if (post.kind === "x")
		return xPostImage(
			got(
				await remoteJson(
					`https://cdn.syndication.twimg.com/tweet-result?id=${post.id}&token=${xToken(post.id)}`,
					// 名乗らない要求は 400 で断られる（Workers の fetch は User-Agent を付けない）
					{ headers: { "user-agent": "magari.cc (+https://magari.cc/)" } },
				),
			),
		);
	return misskeyNoteImage(
		got(
			await remoteJson(`https://${post.host}/api/notes/show`, {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ noteId: post.id }),
			}),
		),
	);
}

// 告知のポストの 1 枚目の画像を R2 に写し、フライヤーのキーを返す
export async function putPostFlyer(
	media: R2Bucket,
	images: ImagesBinding | undefined,
	eventId: string,
	url: string | null,
	strict = false,
	onText?: (text: string) => void,
): Promise<string | null> {
	const image = url && (await postImageUrl(url, strict, onText));
	const file = image && (await remoteFile(image, MAX_FLYER));
	if (strict && image && !file) throw new Error("画像に届かない");
	// 受け取るのは、手で上げるフライヤーと同じ種類まで
	if (!file || checkFlyer(file)) return null;
	return putFlyer(media, eventId, file, await imageSize(images, file));
}
