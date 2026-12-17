import { variantKeys } from "#lib/media.ts";

// 告知のポストに画像が何枚か付いていたときの、2 枚目からのフライヤーのキー。
// 1 枚目（events.cover_key）の R2 の控え（customMetadata.more）に書いてある（post-flyer.ts の putImageFlyers）。
// 1 枚目に付いて回るので、繰り返しの回で同じ画像を指しても、付け替えても、消しても、列を足さずに揃う
export async function moreFlyers(
	media: R2Bucket,
	key: string,
): Promise<string[]> {
	const more = (await media.head(key))?.customMetadata?.more;
	if (!more) return [];
	try {
		const keys: unknown = JSON.parse(more);
		return Array.isArray(keys)
			? keys.filter((k): k is string => typeof k === "string")
			: [];
	} catch {
		return [];
	}
}

// R2 の画像を消す。初めて求められたときに作った縮小版（src/routes/i）と、2 枚目からのフライヤーも一緒に消す
export async function deleteMedia(media: R2Bucket, key: string): Promise<void> {
	const keys = [key, ...(await moreFlyers(media, key))];
	await media.delete(keys.flatMap((k) => [k, ...variantKeys(k)]));
}

// 上げられた画像の大きさ（Cloudflare Images の info。変換の回数には数えられない）。
// 調べられなくても上げるのは止めない: 大きさは <img> の場所取りに使うだけ
export async function imageSize(
	images: ImagesBinding | undefined,
	file: File,
): Promise<{ width: number; height: number } | null> {
	try {
		const info = await images?.info(file.stream());
		return info && "width" in info
			? { width: info.width, height: info.height }
			: null;
	} catch {
		return null;
	}
}
