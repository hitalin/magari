import { describe, expect, it } from "vitest";
import { scheduleDays, scheduleRange, scheduleText } from "./schedule";
import type { EventSummary } from "./types";

const event = (over: Partial<EventSummary>): EventSummary => ({
	id: "abc",
	title: "カレーの会",
	startsAt: "2026-12-14T10:00:00.000Z",
	endsAt: "2026-12-14T13:00:00.000Z",
	allDay: false,
	area: null,
	locationName: null,
	onlineUrl: null,
	space: null,
	room: null,
	hosts: [],
	flyerUrl: null,
	flyerLook: null,
	...over,
});
// 2026-12-13(日) 21:00 JST
const now = new Date("2026-12-13T12:00:00.000Z");

describe("scheduleRange", () => {
	it("7 日間は、今日の 0 時（JST）から 7 日ぶん", () => {
		const r = scheduleRange("week", now);
		expect(r.from.toISOString()).toBe("2026-12-12T15:00:00.000Z");
		expect(r.to.toISOString()).toBe("2026-12-19T15:00:00.000Z");
		expect(r.label).toBe("12/13(日)〜12/19(土)");
	});
	it("今月は今日から月末まで、来月は年をまたいでも次の月の 1 日から末日まで", () => {
		const month = scheduleRange("month", now);
		expect(month.from.toISOString()).toBe("2026-12-12T15:00:00.000Z");
		expect(month.to.toISOString()).toBe("2026-12-31T15:00:00.000Z");
		expect(month.label).toBe("12月");
		const next = scheduleRange("next", now);
		expect(next.from.toISOString()).toBe("2026-12-31T15:00:00.000Z");
		expect(next.to.toISOString()).toBe("2027-01-31T15:00:00.000Z");
		expect(next.label).toBe("1月");
	});
});

describe("scheduleDays", () => {
	const range = scheduleRange("week", now);
	it("範囲の中の会を、日ごとにまとめる。今日すでに始まった会も入れる", () => {
		const days = scheduleDays(
			[
				event({ id: "a", startsAt: "2026-12-13T09:00:00.000Z" }),
				event({
					id: "b",
					title: "朝の会",
					startsAt: "2026-12-14T01:00:00.000Z",
				}),
				event({ id: "c" }),
				event({ id: "d", startsAt: "2026-12-19T15:00:00.000Z" }),
				event({ id: "e", startsAt: "2026-12-12T14:00:00.000Z" }),
			],
			range,
			"curry_shop",
		);
		expect(days.map((d) => `${d.date}(${d.weekday})`)).toEqual([
			"12/13(日)",
			"12/14(月)",
		]);
		expect(days[1].items.map((i) => `${i.time} ${i.title}`)).toEqual([
			"10:00 朝の会",
			"19:00 カレーの会",
		]);
	});
	it("終日の会は時刻の代わりに「終日」。題の横に、そのページ自身を除いた主催とハコを添える", () => {
		const [day] = scheduleDays(
			[
				event({
					allDay: true,
					startsAt: "2026-12-13T15:00:00.000Z",
					endsAt: "2026-12-14T15:00:00.000Z",
					space: { handle: "curry_shop", name: "カレー屋", kind: "space" },
					hosts: [{ handle: "taro", name: "太郎", kind: "person" }],
				}),
			],
			range,
			"curry_shop",
		);
		expect(day.items[0]).toMatchObject({ time: "終日", with: "太郎" });
	});
});

describe("空いている日", () => {
	it("範囲の中の空いている日を、日付の順に挟む。告知文では募集の 1 行になる", () => {
		const range = scheduleRange("week", now);
		const days = scheduleDays([event({})], range, "curry_shop", [
			"2026-12-13",
			"2026-12-15",
			"2026-12-25",
		]);
		expect(days.map((d) => [d.date, d.vacant])).toEqual([
			["12/13", true],
			["12/14", false],
			["12/15", true],
		]);
		expect(
			scheduleText(
				"カレー屋",
				range.label,
				days,
				"https://magari.cc/@curry_shop",
			),
		).toBe(
			"カレー屋 12/13(日)〜12/19(土)の予定\n12/13(日) 空き（開ける人を募集中）\n12/14(月) 19:00 カレーの会\n12/15(火) 空き（開ける人を募集中）\nhttps://magari.cc/@curry_shop",
		);
	});
});

describe("scheduleText", () => {
	it("名前と期間、1 行に 1 つの会、最後にページの URL", () => {
		const range = scheduleRange("week", now);
		const days = scheduleDays(
			[event({}), event({ id: "b", title: "夜の会", allDay: true })],
			range,
			"curry_shop",
		);
		expect(
			scheduleText(
				"カレー屋",
				range.label,
				days,
				"https://magari.cc/@curry_shop",
			),
		).toBe(
			"カレー屋 12/13(日)〜12/19(土)の予定\n12/14(月) 19:00 カレーの会\n12/14(月) 終日 夜の会\nhttps://magari.cc/@curry_shop",
		);
	});
});
