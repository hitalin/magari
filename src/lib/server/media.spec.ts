import { describe, expect, it, vi } from "vitest";
import { deleteMedia, imageSize, moreFlyers } from "./media";

describe("deleteMedia", () => {
	it("元の画像と一緒に、縮小版と JPEG に直した版も消す", async () => {
		const del = vi.fn(async () => {});
		const head = async () => null;
		await deleteMedia(
			{ delete: del, head } as unknown as R2Bucket,
			"flyers/a/x.jpg",
		);
		expect(del).toHaveBeenCalledWith([
			"flyers/a/x.jpg",
			"variants/flyers/a/x.jpg@128.avif",
			"variants/flyers/a/x.jpg@480.avif",
			"variants/flyers/a/x.jpg@960.avif",
			"variants/flyers/a/x.jpg@1600.avif",
			"variants/flyers/a/x.jpg.jpg",
		]);
	});
	it("告知のポストの 2 枚目からのフライヤーも、1 枚目と一緒に消す", async () => {
		const del = vi.fn(async () => {});
		const head = async () => ({
			customMetadata: { more: JSON.stringify(["flyers/a/y.png"]) },
		});
		await deleteMedia(
			{ delete: del, head } as unknown as R2Bucket,
			"flyers/a/x.jpg",
		);
		expect(del).toHaveBeenCalledWith(
			expect.arrayContaining([
				"flyers/a/x.jpg",
				"flyers/a/y.png",
				"variants/flyers/a/y.png@480.avif",
			]),
		);
	});
});

describe("moreFlyers", () => {
	const bucket = (customMetadata?: Record<string, string>) =>
		({ head: async () => ({ customMetadata }) }) as unknown as R2Bucket;
	it("1 枚目に控えた、2 枚目からのフライヤーのキーを返す", async () => {
		expect(
			await moreFlyers(
				bucket({ more: JSON.stringify(["flyers/a/y.png", "flyers/a/z.jpg"]) }),
				"flyers/a/x.jpg",
			),
		).toEqual(["flyers/a/y.png", "flyers/a/z.jpg"]);
	});
	it("控えが無い、読めない、画像が無いときは空", async () => {
		expect(await moreFlyers(bucket(), "flyers/a/x.jpg")).toEqual([]);
		expect(await moreFlyers(bucket({ more: "x" }), "flyers/a/x.jpg")).toEqual(
			[],
		);
		expect(
			await moreFlyers(
				{ head: async () => null } as unknown as R2Bucket,
				"flyers/a/x.jpg",
			),
		).toEqual([]);
	});
});

describe("imageSize", () => {
	const file = new File([new Uint8Array(3)], "a", { type: "image/png" });
	it("画像の大きさを返す", async () => {
		const images = {
			info: async () => ({
				format: "image/png",
				fileSize: 3,
				width: 1200,
				height: 1700,
			}),
		} as unknown as ImagesBinding;
		expect(await imageSize(images, file)).toEqual({
			width: 1200,
			height: 1700,
		});
	});
	it("調べられなければ null（上げるのは止めない）", async () => {
		const broken = {
			info: async () => {
				throw new Error("9412");
			},
		} as unknown as ImagesBinding;
		expect(await imageSize(broken, file)).toBeNull();
		expect(await imageSize(undefined, file)).toBeNull();
		const svg = {
			info: async () => ({ format: "image/svg+xml" }),
		} as unknown as ImagesBinding;
		expect(await imageSize(svg, file)).toBeNull();
	});
});
