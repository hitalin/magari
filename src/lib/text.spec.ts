import { describe, expect, it } from "vitest";
import { lead, parseBlocks } from "./text";

describe("parseBlocks", () => {
	it("空行で段落を分け、## を見出し、- を箇条書きにする", () => {
		const blocks = parseBlocks(
			"## 使い方\n昼はカフェ。\n夜はバー。\n\n- Wi-Fi\n- 電源\n\n相談ください。",
		);
		expect(blocks).toEqual([
			{ type: "h2", text: "使い方" },
			{ type: "p", lines: ["昼はカフェ。", "夜はバー。"] },
			{ type: "ul", items: ["Wi-Fi", "電源"] },
			{ type: "p", lines: ["相談ください。"] },
		]);
	});

	it("空や null は空配列", () => {
		expect(parseBlocks(null)).toEqual([]);
		expect(parseBlocks("  \n\n")).toEqual([]);
	});
});

describe("lead", () => {
	it("最初の段落を 1 行にして返す（一覧や検索結果の短い説明に使う）", () => {
		expect(lead("昼はカフェ。\n夜はバー。\n\n## 使い方\n相談ください。")).toBe(
			"昼はカフェ。 夜はバー。",
		);
	});
	it("見出しや箇条書きから始まっていれば、記号を外したその 1 行", () => {
		expect(lead("## 使い方\n昼はカフェ。")).toBe("使い方");
		expect(lead("- Wi-Fi\n- 電源")).toBe("Wi-Fi");
	});
	it("長ければ 200 文字で切り、空なら null", () => {
		expect(lead("あ".repeat(300))).toBe("あ".repeat(200));
		expect(lead("")).toBeNull();
		expect(lead(null)).toBeNull();
	});
});
