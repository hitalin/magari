import { describe, expect, it } from "vitest";
import {
	misskeyNoteImage,
	misskeyNoteRead,
	xPostImage,
	xPostRead,
} from "./post-flyer";

describe("misskeyNoteImage", () => {
	const file = (over: object = {}) => ({
		type: "image/png",
		isSensitive: false,
		url: "https://media.example/a.png",
		...over,
	});
	it("ノートに付いた 1 枚目の画像の URL を返す", () => {
		expect(
			misskeyNoteImage({
				cw: null,
				files: [
					file({ type: "video/mp4", url: "https://media.example/v.mp4" }),
					file(),
					file({ url: "https://media.example/b.png" }),
				],
			}),
		).toBe("https://media.example/a.png");
	});
	it("閲覧注意の画像と、内容を畳んだノートの画像は使わない", () => {
		expect(
			misskeyNoteImage({ cw: null, files: [file({ isSensitive: true })] }),
		).toBeNull();
		expect(misskeyNoteImage({ cw: "ネタバレ", files: [file()] })).toBeNull();
	});
	it("画像の無いノートと、読めなかった応答は null", () => {
		expect(misskeyNoteImage({ cw: null, files: [] })).toBeNull();
		expect(misskeyNoteImage(null)).toBeNull();
		expect(misskeyNoteImage({ files: "x" })).toBeNull();
	});
});

describe("xPostImage", () => {
	it("ポストに付いた 1 枚目の写真を、大きい版の URL で返す", () => {
		expect(
			xPostImage({
				mediaDetails: [
					{ type: "video", media_url_https: "https://pbs.twimg.com/v.jpg" },
					{
						type: "photo",
						media_url_https: "https://pbs.twimg.com/media/Abc.jpg",
					},
				],
			}),
		).toBe("https://pbs.twimg.com/media/Abc.jpg?name=large");
	});
	it("閲覧注意のポストと、X の画像置き場でない URL は使わない", () => {
		const mediaDetails = [
			{ type: "photo", media_url_https: "https://pbs.twimg.com/media/Abc.jpg" },
		];
		expect(xPostImage({ possibly_sensitive: true, mediaDetails })).toBeNull();
		expect(
			xPostImage({
				mediaDetails: [
					{ type: "photo", media_url_https: "https://evil.example/a.jpg" },
				],
			}),
		).toBeNull();
	});
	it("写真が無く、告知を引用しているポストは、引用先の写真を返す", () => {
		const quoted_tweet = {
			mediaDetails: [
				{ type: "photo", media_url_https: "https://pbs.twimg.com/media/Q.jpg" },
			],
		};
		expect(xPostImage({ text: "来週はこれ！", quoted_tweet })).toBe(
			"https://pbs.twimg.com/media/Q.jpg?name=large",
		);
		expect(
			xPostImage({
				quoted_tweet: { ...quoted_tweet, possibly_sensitive: true },
			}),
		).toBeNull();
		expect(xPostImage({ possibly_sensitive: true, quoted_tweet })).toBeNull();
	});
	it("写真の無いポストと、読めなかった応答は null", () => {
		expect(xPostImage({ text: "hi" })).toBeNull();
		expect(xPostImage(null)).toBeNull();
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
			image: "https://pbs.twimg.com/media/Q.jpg?name=large",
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
			image: null,
			sensitive: false,
		});
		expect(
			misskeyNoteRead({ text: "x", cw: "注意", user: {} }, "misskey.io")
				?.sensitive,
		).toBe(true);
	});
});
