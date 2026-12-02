import { describe, expect, it, vi } from "vitest";
import {
	buildFreecalendBody,
	fetchFreecalend,
	freecalendMemNo,
	monthsBetween,
	parseFreecalendResponse,
} from "./freecalend";

const set = (key: string, title: string) =>
	JSON.stringify([
		"set",
		JSON.stringify([
			"hda",
			"on",
			key,
			[[2026, 12, 3, 0, 0, 0, 3, 0, "木"], title, null, "", "", "", "", ""],
		]),
		"1792117185",
		null,
		"e",
	]);
const RESPONSE = `[${[
	'["get","cald-317765-2026-12","1602144014","noexs"]',
	set("cald-317765-2026-12-3", "初見歓迎バー｜ほうた店長"),
	set("cald-317765-2026-12-4", "仮予約"),
	set("cald-317765-2026-12-28", ""),
	set("cald-317765-2026-12-31", "休み"),
	set("cald-317765-2027-1-7", "16-21時 第4弾 大好きなバー"),
	'["none",[],"cald-317765-2026-12-9","1602144014"]',
].join(",")}]`;

describe("freecalend", () => {
	it("URL から mem 番号を取る", () => {
		expect(freecalendMemNo("https://freecalend.com/open/mem317765")).toBe(
			"317765",
		);
		expect(freecalendMemNo("https://example.com/")).toBeNull();
	});
	it("範囲に含まれる月を JST で列挙する", () => {
		// JST 11/30 23:00 〜 翌年 1/1
		expect(
			monthsBetween(
				new Date("2026-11-30T14:00:00Z"),
				new Date("2027-01-01T00:00:00Z"),
			),
		).toEqual([
			{ y: 2026, m: 11 },
			{ y: 2026, m: 12 },
			{ y: 2027, m: 1 },
		]);
	});
	it("本文は月キーと 31 日分の日キーに ok フラグを付け、2 重に URL エンコードする", () => {
		const body = buildFreecalendBody("317765", [{ y: 2026, m: 12 }]);
		expect(
			body.startsWith("target_mem_no=317765&version=3&mem_no=0&keys="),
		).toBe(true);
		const keys = JSON.parse(
			decodeURIComponent(
				decodeURIComponent(/keys=([^&]+)/.exec(body)?.[1] ?? ""),
			),
		);
		expect(keys.data).toHaveLength(32);
		expect(keys.data[0]).toEqual([
			"cald-317765-2026-12",
			"1602144014",
			"1602144014",
			[["ok-317765-all-r-cald", true]],
			[],
		]);
		expect(keys.data[31][0]).toBe("cald-317765-2026-12-31");
	});
	it("set の日だけを JST 終日の会にし、空・休み・仮予約は飛ばす", () => {
		const cal = parseFreecalendResponse(RESPONSE, "317765");
		expect(cal.events.map((e) => e.summary)).toEqual([
			"初見歓迎バー｜ほうた店長",
			"16-21時 第4弾 大好きなバー",
		]);
		const e = cal.events[0];
		expect(e.uid).toBe("freecalend-317765-2026-12-03");
		expect(e.allDay).toBe(true);
		expect(e.start.toISOString()).toBe("2026-12-02T15:00:00.000Z");
		expect(e.end?.toISOString()).toBe("2026-12-03T15:00:00.000Z");
	});
});

// イベントバーABEER の書き方。1 日の枠に 2 店ぶんが並び、店は ＜＞ の札、1日店長は X へのリンク、時刻は次の行
const ABEER = `[${[
	set(
		"cald-188316-2026-12-4",
		'<a href="https://x.com/someone" target="_blank" rel="nofollow">愛澤さん</a>＜浜松町＞\n18-23',
	),
	set(
		"cald-188316-2026-12-5",
		'<a href="https://x.com/mero" target="_blank" rel="nofollow">メロさん</a>生誕祭＜浜松町＞\n<a href="https://x.com/nina" target="_blank" rel="nofollow">になさん</a>・るいさん＜目黒＞\n15:30-17:30／18:00-20:00',
	),
	set("cald-188316-2026-12-7", "貸切営業＜浜松町＞\n17:30-22:30"),
	set(
		"cald-188316-2026-12-8",
		"通常営業＜浜松町＞\n18-23\nふじいさん＜目黒＞\n18-22\n",
	),
	set(
		"cald-188316-2026-12-23",
		"タコパバー＜浜松町＞\n18:30~\n貸切営業 ＜目黒＞\n19-21",
	),
	set("cald-188316-2026-12-27", "侍さん生誕祭＜浜松町＞\nヤグチさん＆侍さん"),
	set("cald-188316-2027-1-30", "50言語バー\nそーにゃさん＜浜松町＞\n17-22"),
].join(",")}]`;

describe("店ごとに分ける freecalend", () => {
	const of = (shop?: string) =>
		parseFreecalendResponse(ABEER, "188316", shop).events.map((e) => [
			e.uid.slice(-5),
			e.summary,
			e.allDay ? null : e.start.toISOString().slice(11, 16),
			e.allDay ? null : (e.end?.toISOString().slice(11, 16) ?? "open"),
		]);
	it("札の付いた店の会だけを取り、時刻の行を開始と終了にする", () => {
		expect(of("浜松町")).toEqual([
			["12-04", "愛澤さん", "09:00", "14:00"],
			["12-05", "メロさん生誕祭", null, null],
			["12-23", "タコパバー", "09:30", "open"],
			["12-27", "侍さん生誕祭 ヤグチさん＆侍さん", null, null],
			["01-30", "50言語バー そーにゃさん", "08:00", "13:00"],
		]);
	});
	it("通常営業と貸切は会にせず、2 部制は最初の開始から最後の終了まで", () => {
		expect(of("目黒")).toEqual([
			["12-05", "になさん・るいさん", "06:30", "11:00"],
			["12-08", "ふじいさん", "09:00", "13:00"],
		]);
	});
	it("1日店長へのリンクは、題から外して説明に残す", () => {
		const cal = parseFreecalendResponse(ABEER, "188316", "目黒");
		expect(cal.events[0].description).toBe('<a href="https://x.com/nina">');
		expect(cal.events[1].description).toBeNull();
	});
	it("店を指定しなければ、1 日を 1 つの会として読む", () => {
		const cal = parseFreecalendResponse(
			`[${set("cald-216594-2026-12-6", '<a href="https://x.com/airi" target="_blank" rel="nofollow">西條さん</a>生誕祭\n17-22')}]`,
			"216594",
		);
		expect(cal.events).toHaveLength(1);
		expect(cal.events[0].summary).toBe("西條さん生誕祭");
		expect(cal.events[0].start.toISOString()).toBe("2026-12-06T08:00:00.000Z");
		expect(cal.events[0].end?.toISOString()).toBe("2026-12-06T13:00:00.000Z");
	});
});

describe("fetchFreecalend", () => {
	it("取りに行く先が連絡先を辿れるよう、User-Agent に説明ページの URL を入れる", async () => {
		const fetchMock = vi.fn(
			async (_url: string, _init: RequestInit) =>
				new Response(JSON.stringify({ data: [] })),
		);
		vi.stubGlobal("fetch", fetchMock);
		try {
			await fetchFreecalend(
				"https://freecalend.com/open/mem12345",
				new Date("2026-12-01T00:00:00Z"),
				new Date("2026-12-02T00:00:00Z"),
			).catch(() => {});
		} finally {
			vi.unstubAllGlobals();
		}
		const ua = new Headers(fetchMock.mock.calls[0][1].headers).get(
			"user-agent",
		);
		expect(ua).toContain("https://magari.cc/owners");
	});
});
