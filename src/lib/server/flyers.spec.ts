import { describe, expect, it } from "vitest";
import { variantKeys } from "#lib/media.ts";
import { flyerKeys, saveFlyerKeys } from "./flyers";
import { moreFlyers } from "./media";

type Stored = { body: string; type: string; more?: string };

// R2 の代わり。置いた画像と、書き込んだ回数を持つ
function bucket(init: Record<string, Stored>) {
	const store = new Map(Object.entries(init));
	const puts: string[] = [];
	const media = {
		head: async (key: string) => {
			const o = store.get(key);
			return o ? { customMetadata: o.more ? { more: o.more } : {} } : null;
		},
		get: async (key: string) => {
			const o = store.get(key);
			return o
				? {
						arrayBuffer: async () => new TextEncoder().encode(o.body).buffer,
						httpMetadata: { contentType: o.type },
					}
				: null;
		},
		put: async (
			key: string,
			body: ArrayBuffer,
			opts: {
				httpMetadata?: { contentType?: string };
				customMetadata?: { more?: string };
			},
		) => {
			puts.push(key);
			store.set(key, {
				body: new TextDecoder().decode(body),
				type: opts.httpMetadata?.contentType ?? "",
				more: opts.customMetadata?.more,
			});
		},
		delete: async (keys: string[]) => {
			for (const k of keys) store.delete(k);
		},
	} as unknown as R2Bucket;
	return { media, store, puts };
}

const A = "flyers/e1/a-600x800.jpg";
const B = "flyers/e1/b.png";
const C = "flyers/e1/c.webp";
const three = () =>
	bucket({
		[A]: { body: "a", type: "image/jpeg", more: JSON.stringify([B, C]) },
		[B]: { body: "b", type: "image/png" },
		[C]: { body: "c", type: "image/webp" },
		[variantKeys(A)[0]]: { body: "a-small", type: "image/avif" },
	});

describe("flyerKeys", () => {
	it("1 枚目と、そこに控えた 2 枚目からを、貼る順に返す", async () => {
		expect(await flyerKeys(three().media, A)).toEqual([A, B, C]);
	});
	it("上げた画像が無ければ空", async () => {
		expect(await flyerKeys(three().media, null)).toEqual([]);
	});
});

describe("saveFlyerKeys", () => {
	it("足した画像を、1 枚目の控えに書く", async () => {
		const { media, store } = bucket({
			[A]: { body: "a", type: "image/jpeg" },
			[B]: { body: "b", type: "image/png" },
		});
		expect(await saveFlyerKeys(media, "e1", [A], [A, B], false)).toBe(A);
		expect(await moreFlyers(media, A)).toEqual([B]);
		expect(store.get(A)).toMatchObject({ body: "a", type: "image/jpeg" });
	});
	it("1 枚目を消すと、2 枚目が 1 枚目になり、消した画像は縮小版ごと消える", async () => {
		const { media, store } = three();
		expect(await saveFlyerKeys(media, "e1", [A, B, C], [B, C], false)).toBe(B);
		expect(await moreFlyers(media, B)).toEqual([C]);
		expect(store.get(B)).toMatchObject({ body: "b", type: "image/png" });
		expect(store.has(A)).toBe(false);
		expect(store.has(variantKeys(A)[0])).toBe(false);
		expect(store.has(C)).toBe(true);
	});
	it("2 枚目を消しても、ほかの画像は残る", async () => {
		const { media, store } = three();
		expect(await saveFlyerKeys(media, "e1", [A, B, C], [A, C], false)).toBe(A);
		expect(await moreFlyers(media, A)).toEqual([C]);
		expect(store.has(B)).toBe(false);
		expect(store.has(C)).toBe(true);
	});
	it("最後の 1 枚を消すと、何も残らない", async () => {
		const { media, store } = bucket({ [A]: { body: "a", type: "image/jpeg" } });
		expect(await saveFlyerKeys(media, "e1", [A], [], false)).toBeNull();
		expect(store.size).toBe(0);
	});
	it("並べ替えると、先頭になった画像が 1 枚目になる", async () => {
		const { media } = three();
		expect(await saveFlyerKeys(media, "e1", [A, B, C], [B, A, C], false)).toBe(
			B,
		);
		expect(await flyerKeys(media, B)).toEqual([B, A, C]);
	});
	it("変わらなければ、書き直さない", async () => {
		const { media, puts } = three();
		expect(await saveFlyerKeys(media, "e1", [A, B, C], [A, B, C], false)).toBe(
			A,
		);
		expect(puts).toEqual([]);
	});
	it("ほかの会も同じ画像を使っているなら、元は触らずに写しを作る", async () => {
		const { media, store } = three();
		const cover = await saveFlyerKeys(media, "e2", [A, B, C], [C, A], true);
		const keys = await flyerKeys(media, cover);
		expect(keys).toHaveLength(2);
		for (const k of keys) expect(k.startsWith("flyers/e2/")).toBe(true);
		expect(keys.map((k) => store.get(k)?.body)).toEqual(["c", "a"]);
		// 大きさは名前に入れたまま
		expect(keys[1]).toMatch(/-600x800\.jpg$/);
		// 元の 1 組はそのまま
		expect(await flyerKeys(media, A)).toEqual([A, B, C]);
		expect(store.get(B)?.body).toBe("b");
	});
});
