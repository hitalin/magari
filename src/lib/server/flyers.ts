import { shortId } from "#lib/id.ts";
import { sizedName, sizeOf, variantKeys } from "#lib/media.ts";
import { moreFlyers } from "./media.ts";

// 会のフライヤーのキーを、貼る順に（1 枚目が events.cover_key、2 枚目からは 1 枚目の R2 の控え）
export async function flyerKeys(
	media: R2Bucket,
	coverKey: string | null,
): Promise<string[]> {
	return coverKey ? [coverKey, ...(await moreFlyers(media, coverKey))] : [];
}

// from の画像を to に置く。more は 2 枚目からのキーで、to の控えに書く（R2 は控えだけを書き換えられない）
async function copy(
	media: R2Bucket,
	from: string,
	to: string,
	more: string[] = [],
): Promise<void> {
	const obj = await media.get(from);
	if (!obj) return;
	await media.put(to, await obj.arrayBuffer(), {
		httpMetadata: obj.httpMetadata,
		...(more.length ? { customMetadata: { more: JSON.stringify(more) } } : {}),
	});
}

// 1 枚ずつ足す・消す・並べ替えたあとの並び（keys）を R2 に書き、1 枚目のキーを返す（無ければ null）。
// old は今の並び。shared は、替えない会（繰り返しのほかの回）も同じ 1 枚目を使っているとき:
// 元の 1 組には触らず、残す画像の写しでこの会の 1 組を作る
export async function saveFlyerKeys(
	media: R2Bucket,
	eventId: string,
	old: string[],
	keys: string[],
	shared: boolean,
): Promise<string | null> {
	if (shared) {
		const forked: string[] = [];
		// 1 枚目は、2 枚目からのキーが決まってから置く
		for (const [i, key] of [...keys.entries()].reverse()) {
			if (!old.includes(key)) {
				forked.unshift(key);
				continue;
			}
			const ext = key.slice(key.lastIndexOf(".") + 1);
			const to = `flyers/${eventId}/${sizedName(shortId(), ext, sizeOf(key))}`;
			await copy(media, key, to, i === 0 ? forked : []);
			forked.unshift(to);
		}
		keys = forked;
	}
	const [first, ...rest] = keys;
	if (
		first &&
		JSON.stringify(await moreFlyers(media, first)) !== JSON.stringify(rest)
	)
		await copy(media, first, first, rest);
	// 外した画像だけを消す。deleteMedia は使わない（前の 1 枚目の控えをたどって、残す画像まで消してしまう）
	const gone = shared ? [] : old.filter((k) => !keys.includes(k));
	if (gone.length)
		await media.delete(gone.flatMap((k) => [k, ...variantKeys(k)]));
	return first ?? null;
}
