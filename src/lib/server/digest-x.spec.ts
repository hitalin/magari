import { describe, expect, it } from "vitest";
import type { DigestRow } from "./digest";
import { weight, xDrafts, xSafe } from "./digest-x";

const DAY = "2026-12-17";

const row = (over: Partial<DigestRow> = {}): DigestRow => ({
	eventId: "e1",
	area: "東京",
	venue: "イベントバーエデン神田",
	time: "17:00",
	title: "ごみごはん",
	coverKey: null,
	...over,
});
const many = (n: number, over: Partial<DigestRow> = {}) =>
	Array.from({ length: n }, (_, i) =>
		row({ eventId: `e${i}`, title: `会${i}`, ...over }),
	);

describe("weight", () => {
	it("ASCII は 1、ほかは 2（X の数え方より多めに数える）", () => {
		expect(weight("abc 12:00")).toBe(9);
		expect(weight("エデン")).toBe(6);
		expect(weight("🎤")).toBe(2);
	});
});

describe("xSafe", () => {
	it("リンク・メンション・タグになる文字を無くす", () => {
		expect(xSafe("沖縄時間Part.3 ver.2")).toBe("沖縄時間Part．3 ver．2");
		expect(xSafe("Dr.健康相談バー")).toBe("Dr．健康相談バー");
		expect(xSafe("詳細 https://example.com/a?b=1 にて")).toBe("詳細 にて");
		expect(xSafe("#初心者歓迎 ＃交流 $EDEN")).toBe("初心者歓迎 交流 EDEN");
		expect(xSafe("タロットと流しの歌唄い@ミルズ大阪店")).toBe(
			"タロットと流しの歌唄い ミルズ大阪店",
		);
		expect(xSafe("出入り自由　（）")).toBe("出入り自由");
	});
});

describe("xDrafts", () => {
	it("地域ごとに 1 本。見出し、会（時刻とハコ、次の行に題）、タグを、空の行で分ける", () => {
		const { drafts } = xDrafts(DAY, [
			row(),
			row({
				eventId: "e2",
				area: "兵庫",
				venue: "イベントバーエデン神戸",
				time: "18:00",
				title: "婚活お悩み相談バー｜ガルシア",
				coverKey: "flyers/kobe.jpg",
			}),
			row({ eventId: "e3", area: "福岡", venue: "イベントバーエデン福岡" }),
			row({ eventId: "e4", area: "神奈川", venue: "イベントバーエデン横浜" }),
			row({ eventId: "e5", area: null, venue: null }),
		]);
		expect(drafts).toEqual([
			{
				text: "12/17(木) 東京\n\n17:00 エデン神田\nごみごはん\n\n#まがり東京 #東京イベント #イベントバー",
				eventIds: ["e1"],
				coverKeys: [],
				continues: false,
			},
			{
				text: "12/17(木) 関西\n\n18:00 エデン神戸\n婚活お悩み相談バー｜ガルシア\n\n#まがり関西 #関西イベント #イベントバー",
				eventIds: ["e2"],
				coverKeys: ["flyers/kobe.jpg"],
				continues: false,
			},
			{
				text: "12/17(木) 神奈川・福岡・そのほか\n\n17:00 エデン横浜\nごみごはん\n\n17:00 エデン福岡\nごみごはん\n\n17:00\nごみごはん\n\n#まがり各地 #イベントバー",
				eventIds: ["e4", "e3", "e5"],
				coverKeys: [],
				continues: false,
			},
		]);
	});

	it("ハコの名前は、住所の続きを落として短くする", () => {
		const { drafts } = xDrafts(DAY, [
			row({ venue: "スパイスカレーミルズ大阪店, 日本、〒534-0021 大阪府" }),
		]);
		expect(drafts[0].text).toContain("17:00 スパイスカレーミルズ大阪店\n");
	});

	it("長い題は切って「…」", () => {
		const { drafts } = xDrafts(DAY, [row({ title: "あ".repeat(40) })]);
		expect(drafts[0].text).toContain(`\n${"あ".repeat(29)}…\n`);
		expect(drafts[0].text).not.toContain("あ".repeat(30));
	});

	it("4 行を超えるかたまりは、行数をならして分ける", () => {
		const { drafts } = xDrafts(DAY, many(9));
		expect(drafts.map((d) => d.eventIds.length)).toEqual([3, 3, 3]);
		// 2 本目からは、前の本への返信でつなぐ（タイムラインで順に読めるように）
		expect(drafts.map((d) => d.continues)).toEqual([false, true, true]);
		expect(drafts.map((d) => d.text.split("\n")[0])).toEqual([
			"12/17(木) 東京 (1/3)",
			"12/17(木) 東京 (2/3)",
			"12/17(木) 東京 (3/3)",
		]);
	});

	it("280 に収まらなければ、本数を増やして分け直す", () => {
		// 1 行の重みが 130 前後。4 行は入らない
		const { drafts } = xDrafts(
			DAY,
			many(4, { venue: "あ".repeat(20), title: "い".repeat(30) }),
		);
		expect(drafts.map((d) => d.eventIds.length)).toEqual([2, 2]);
		for (const d of drafts) expect(weight(d.text)).toBeLessThanOrEqual(280);
	});

	it("1 つのかたまりは 3 本まで。入らない分は「ほか N 件」", () => {
		const { drafts } = xDrafts(DAY, many(14));
		expect(drafts).toHaveLength(3);
		expect(drafts.map((d) => d.eventIds.length)).toEqual([4, 4, 4]);
		expect(drafts[2].text.split("\n").slice(-3)).toEqual([
			"ほか 2 件",
			"",
			"#まがり東京 #東京イベント #イベントバー",
		]);
		for (const d of drafts) expect(weight(d.text)).toBeLessThanOrEqual(280);
	});

	it("会の行には、リンクやメンションやタグになる文字が無い（タグは運営が決めたものだけ）", () => {
		const { drafts } = xDrafts(DAY, [
			row({ title: "@someone #tag $X note.com https://a.b/c", venue: "a.b店" }),
		]);
		expect(drafts[0].text.split("\n").slice(0, -1).join("\n")).not.toMatch(
			/[.@＠#＃$]|http/,
		);
		expect(drafts[0].text.match(/[#＃]\S+/g)).toEqual([
			"#まがり東京",
			"#東京イベント",
			"#イベントバー",
		]);
	});

	it("無害化して題が空になった行は省く", () => {
		const { drafts, dropped } = xDrafts(DAY, [row({ title: "https://a.b/c" })]);
		expect(drafts).toEqual([]);
		expect(dropped).toEqual([
			{ eventId: "e1", title: "https://a.b/c", reason: "題が空" },
		]);
	});

	it("会が無ければ、何も出さない", () => {
		expect(xDrafts(DAY, []).drafts).toEqual([]);
	});
});
