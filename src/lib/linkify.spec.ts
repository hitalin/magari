import { describe, expect, it } from "vitest";
import { linkify } from "./linkify";

describe("linkify", () => {
	it("文の中の URL を、押せる部分として切り出す", () => {
		expect(linkify("告知：https://x.com/a/status/1 です")).toEqual([
			{ text: "告知：" },
			{ text: "https://x.com/a/status/1", url: "https://x.com/a/status/1" },
			{ text: " です" },
		]);
	});
	it("URL が無ければ、文をそのまま返す", () => {
		expect(linkify("ただの文\n2 行目")).toEqual([{ text: "ただの文\n2 行目" }]);
	});
	it("文末の句読点や閉じ括弧は URL に入れない", () => {
		expect(linkify("（https://example.com/a）。")).toEqual([
			{ text: "（" },
			{ text: "https://example.com/a", url: "https://example.com/a" },
			{ text: "）。" },
		]);
		expect(linkify("見てね https://example.com/a.")).toEqual([
			{ text: "見てね " },
			{ text: "https://example.com/a", url: "https://example.com/a" },
			{ text: "." },
		]);
	});
	it("http と https だけをリンクにする", () => {
		expect(linkify("javascript:alert(1) ftp://example.com")).toEqual([
			{ text: "javascript:alert(1) ftp://example.com" },
		]);
	});
	it("改行で URL を切る", () => {
		expect(linkify("https://a.example/x\nhttps://b.example/y")).toEqual([
			{ text: "https://a.example/x", url: "https://a.example/x" },
			{ text: "\n" },
			{ text: "https://b.example/y", url: "https://b.example/y" },
		]);
	});
});
