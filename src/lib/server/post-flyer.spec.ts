import { describe, expect, it } from "vitest";
import {
	misskeyNoteImages,
	misskeyNoteRead,
	xPostImages,
	xPostRead,
} from "./post-flyer";

describe("misskeyNoteImages", () => {
	const file = (over: object = {}) => ({
		type: "image/png",
		isSensitive: false,
		url: "https://media.example/a.png",
		...over,
	});
	it("ノートに付いた画像の URL を、付いた順に返す", () => {
		expect(
			misskeyNoteImages({
				cw: null,
				files: [
					file({ type: "video/mp4", url: "https://media.example/v.mp4" }),
					file(),
					file({ url: "https://media.example/b.png" }),
				],
			}),
		).toEqual(["https://media.example/a.png", "https://media.example/b.png"]);
	});
	it("4 枚まで", () => {
		const files = [1, 2, 3, 4, 5].map((n) =>
			file({ url: `https://media.example/${n}.png` }),
		);
		expect(misskeyNoteImages({ cw: null, files })).toHaveLength(4);
	});
	it("閲覧注意の画像と、内容を畳んだノートの画像は使わない", () => {
		expect(
			misskeyNoteImages({ cw: null, files: [file({ isSensitive: true })] }),
		).toEqual([]);
		expect(misskeyNoteImages({ cw: "ネタバレ", files: [file()] })).toEqual([]);
	});
	it("1 枚目が閲覧注意なら、どれも使わない。2 枚目からの閲覧注意は、その画像だけ外す", () => {
		const b = file({ url: "https://media.example/b.png" });
		expect(
			misskeyNoteImages({ cw: null, files: [file({ isSensitive: true }), b] }),
		).toEqual([]);
		expect(
			misskeyNoteImages({
				cw: null,
				files: [file(), { ...b, isSensitive: true }],
			}),
		).toEqual(["https://media.example/a.png"]);
	});
	it("画像の無いノートと、読めなかった応答は空", () => {
		expect(misskeyNoteImages({ cw: null, files: [] })).toEqual([]);
		expect(misskeyNoteImages(null)).toEqual([]);
		expect(misskeyNoteImages({ files: "x" })).toEqual([]);
	});
});

describe("xPostImages", () => {
	it("ポストに付いた写真を、付いた順に、大きい版の URL で返す", () => {
		expect(
			xPostImages({
				mediaDetails: [
					{ type: "video", media_url_https: "https://pbs.twimg.com/v.jpg" },
					{
						type: "photo",
						media_url_https: "https://pbs.twimg.com/media/Abc.jpg",
					},
					{
						type: "photo",
						media_url_https: "https://pbs.twimg.com/media/Def.jpg",
					},
				],
			}),
		).toEqual([
			"https://pbs.twimg.com/media/Abc.jpg?name=large",
			"https://pbs.twimg.com/media/Def.jpg?name=large",
		]);
	});
	it("閲覧注意のポストと、X の画像置き場でない URL は使わない", () => {
		const mediaDetails = [
			{ type: "photo", media_url_https: "https://pbs.twimg.com/media/Abc.jpg" },
		];
		expect(xPostImages({ possibly_sensitive: true, mediaDetails })).toEqual([]);
		expect(
			xPostImages({
				mediaDetails: [
					{ type: "photo", media_url_https: "https://evil.example/a.jpg" },
				],
			}),
		).toEqual([]);
	});
	it("写真が無く、告知を引用しているポストは、引用先の写真を返す", () => {
		const quoted_tweet = {
			mediaDetails: [
				{ type: "photo", media_url_https: "https://pbs.twimg.com/media/Q.jpg" },
			],
		};
		expect(xPostImages({ text: "来週はこれ！", quoted_tweet })).toEqual([
			"https://pbs.twimg.com/media/Q.jpg?name=large",
		]);
		expect(
			xPostImages({
				quoted_tweet: { ...quoted_tweet, possibly_sensitive: true },
			}),
		).toEqual([]);
		expect(xPostImages({ possibly_sensitive: true, quoted_tweet })).toEqual([]);
	});
	it("写真の無いポストと、読めなかった応答は空", () => {
		expect(xPostImages({ text: "hi" })).toEqual([]);
		expect(xPostImages(null)).toEqual([]);
	});
});

describe("xPostRead / misskeyNoteRead", () => {
	it("X のポストの、投稿した人・本文・引用先を読む", () => {
		expect(
			xPostRead({
				text: "来週はこれ！",
				user: { screen_name: "host_a" },
				quoted_tweet: {
					text: "12/26 漢検忘年会",
					user: { screen_name: "EBE_Nippori" },
					mediaDetails: [
						{
							type: "photo",
							media_url_https: "https://pbs.twimg.com/media/Q.jpg",
						},
					],
				},
			}),
		).toEqual({
			author: "host_a",
			text: "来週はこれ！",
			quoted: { author: "EBE_Nippori", text: "12/26 漢検忘年会" },
			images: ["https://pbs.twimg.com/media/Q.jpg?name=large"],
			sensitive: false,
		});
		expect(xPostRead({ text: "a", possibly_sensitive: true })?.sensitive).toBe(
			true,
		);
		expect(xPostRead(null)).toBeNull();
	});
	it("Misskey のノートの投稿した人は、サーバーを付けて読む。畳んだノートは閲覧注意の扱い", () => {
		expect(
			misskeyNoteRead(
				{ text: "やります", user: { username: "bar", host: null }, files: [] },
				"misskey.io",
			),
		).toEqual({
			author: "bar@misskey.io",
			text: "やります",
			quoted: null,
			images: [],
			sensitive: false,
		});
		expect(
			misskeyNoteRead({ text: "x", cw: "注意", user: {} }, "misskey.io")
				?.sensitive,
		).toBe(true);
	});
});
