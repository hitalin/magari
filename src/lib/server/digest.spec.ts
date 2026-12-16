import { describe, expect, it } from "vitest";
import { type DigestEvent, digestRows, stripHandles } from "./digest";

const DAY = "2026-12-17";
// JST 11:50
const NOW = new Date("2026-12-17T02:50:00Z");

const event = (over: Partial<DigestEvent> = {}): DigestEvent => ({
	id: "e1",
	title: "ごみごはん",
	description: null,
	url: null,
	// JST 17:00〜23:00
	startsAt: new Date("2026-12-17T08:00:00Z"),
	endsAt: new Date("2026-12-17T14:00:00Z"),
	allDay: false,
	area: "東京",
	spaceName: "イベントバーエデン神田",
	locationName: null,
	source: "eden-kanda/main",
	coverKey: null,
	urlUnverified: false,
	...over,
});

const ctx = (over: object = {}) => ({
	day: DAY,
	now: NOW,
	sourceIds: new Set(["eden-kanda", "shinitai-bar"]),
	failing: new Set<string>(),
	optOuts: new Set<string>(),
	blockedTitles: [] as string[],
	...over,
});

const rows = (e: DigestEvent, c = ctx()) => digestRows([e], c);

describe("stripHandles", () => {
	it("題に書かれた X の ID を、ID ごと落として片づける", () => {
		expect(
			stripHandles("格闘技やれBAR？(もっふ@moffu_kapibara )スタッフもこたろう"),
		).toBe("格闘技やれBAR？(もっふ)スタッフもこたろう");
		expect(stripHandles("しょぼい朝カフェ by @hitalin")).toBe(
			"しょぼい朝カフェ",
		);
		expect(stripHandles("お悩みバー(@utano_iy)")).toBe("お悩みバー");
		expect(stripHandles("出張スアール ＠suahl_osaka @m_quiz_vv_R")).toBe(
			"出張スアール",
		);
	});

	it("ID の付かない「by 名前」や、店の名前の前の @ は題のまま", () => {
		expect(stripHandles("珍しい洋酒バー　byぱらさいと")).toBe(
			"珍しい洋酒バー　byぱらさいと",
		);
		expect(stripHandles("by関西女神@misatea33")).toBe("by関西女神");
		expect(stripHandles("タロットと流しの歌唄い@ミルズ大阪店")).toBe(
			"タロットと流しの歌唄い@ミルズ大阪店",
		);
	});

	it("ID だけの題は、@ を外した ID を題にする", () => {
		expect(stripHandles("@kamon178")).toBe("kamon178");
	});
});

describe("digestRows", () => {
	it("行は、ハコ・時刻・ID を落とした題", () => {
		const { rows: got, dropped } = rows(
			event({ title: "中国茶会カフェ(藍笹ミキコ@0I0H0 )" }),
		);
		expect(dropped).toEqual([]);
		expect(got).toEqual([
			{
				eventId: "e1",
				area: "東京",
				venue: "イベントバーエデン神田",
				time: "17:00",
				title: "中国茶会カフェ(藍笹ミキコ)",
				coverKey: null,
			},
		]);
	});

	it("ハコの無い会は会場の名前、どちらも無ければ空", () => {
		const host = { spaceName: null, source: "shinitai-bar/main" };
		expect(
			rows(event({ ...host, locationName: "阿佐ヶ谷ロフト" })).rows[0].venue,
		).toBe("阿佐ヶ谷ロフト");
		expect(rows(event(host)).rows[0].venue).toBeNull();
	});

	it("終日の会は「終日」", () => {
		const { rows: got } = rows(
			event({
				allDay: true,
				startsAt: new Date("2026-12-16T15:00:00Z"),
				endsAt: new Date("2026-12-17T15:00:00Z"),
			}),
		);
		expect(got[0].time).toBe("終日");
	});

	it("運営が書いた取り込み元の会だけ（つないだ予定表と人の会は出さない）", () => {
		for (const source of ["actor-abc/main", "unknown/main", null])
			expect(rows(event({ source })).dropped[0].reason).toBe("取り込み元");
		expect(rows(event({ source: "eden-kanda/manual" })).rows).toHaveLength(1);
	});

	it("予定表を読めていない取り込み元の会は出さない（手で書いた会は出す）", () => {
		const c = ctx({ failing: new Set(["eden-kanda"]) });
		expect(rows(event(), c).dropped[0].reason).toBe("予定表が読めていない");
		expect(rows(event({ source: "eden-kanda/manual" }), c).rows).toHaveLength(
			1,
		);
	});

	it("その日に始まる会だけ", () => {
		expect(
			rows(event({ startsAt: new Date("2026-12-18T08:00:00Z"), endsAt: null }))
				.dropped[0].reason,
		).toBe("別の日");
	});

	it("あと 1 時間で終わる会は出さない（終わりの無い会は出す）", () => {
		// JST 9:00〜12:30
		expect(
			rows(
				event({
					startsAt: new Date("2026-12-17T00:00:00Z"),
					endsAt: new Date("2026-12-17T03:30:00Z"),
				}),
			).dropped[0].reason,
		).toBe("もうすぐ終わる");
		expect(
			rows(event({ startsAt: new Date("2026-12-17T00:00:00Z"), endsAt: null }))
				.rows,
		).toHaveLength(1);
	});

	it("中止・延期・休みの知らせは出さない", () => {
		for (const title of [
			"キャンセル→障がい者結婚相談所バー　byハグム株式会社",
			"延期→マジックバー:市原・MOGAMIダブルバースデーSP",
			"交流バー（中止）",
		])
			expect(rows(event({ title })).dropped[0].reason).toBe("中止・延期");
		expect(rows(event({ title: "お休み" })).dropped[0].reason).toBe("休み");
	});

	it("載せないと決めた主催の会と、運営が止めた題の会は出さない", () => {
		expect(
			rows(
				event({ description: "主催: @someone1" }),
				ctx({ optOuts: new Set(["someone1"]) }),
			).dropped[0].reason,
		).toBe("掲載拒否");
		expect(
			rows(event(), ctx({ blockedTitles: ["ごみ ごはん"] })).dropped[0].reason,
		).toBe("止めた題");
	});

	it("フライヤーは、確かめられなかった告知のものは付けない", () => {
		expect(rows(event({ coverKey: "flyers/a.jpg" })).rows[0].coverKey).toBe(
			"flyers/a.jpg",
		);
		expect(
			rows(event({ coverKey: "flyers/a.jpg", urlUnverified: true })).rows[0]
				.coverKey,
		).toBeNull();
	});

	it("始まる順、同じ時刻はハコの名前の順に並べる", () => {
		const { rows: got } = digestRows(
			[
				event({ id: "b", spaceName: "早稲田あかね" }),
				event({ id: "c", startsAt: new Date("2026-12-17T06:00:00Z") }),
				event({ id: "a", spaceName: "イベントバーエデン神田" }),
			],
			ctx({ sourceIds: new Set(["eden-kanda"]) }),
		);
		expect(got.map((r) => r.eventId)).toEqual(["c", "a", "b"]);
	});
});
