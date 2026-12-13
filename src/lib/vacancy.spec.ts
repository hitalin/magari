import { describe, expect, it } from "vitest";
import type { EventSummary } from "./types";
import { parseOpenDays, vacantDays } from "./vacancy";

const shop = { handle: "curry_shop", name: "カレー屋", kind: "space" as const };
const event = (over: Partial<EventSummary>): EventSummary => ({
	id: "abc",
	title: "カレーの会",
	startsAt: "2026-12-14T10:00:00.000Z",
	endsAt: "2026-12-14T13:00:00.000Z",
	allDay: false,
	area: null,
	locationName: null,
	onlineUrl: null,
	space: shop,
	room: null,
	hosts: [],
	flyerUrl: null,
	flyerLook: null,
	...over,
});
// 2026-12-13(日) 21:00 JST
const now = new Date("2026-12-13T12:00:00.000Z");

describe("parseOpenDays", () => {
	it("曜日（0=日〜6=土）だけを、重ねずに並べる。1 つも無ければ出さない（null）", () => {
		expect(parseOpenDays("5,1,1,x,9")).toBe("15");
		expect(parseOpenDays("0123456")).toBe("0123456");
		expect(parseOpenDays("")).toBeNull();
	});
});

describe("vacantDays", () => {
	it("今日から先の、出すと決めた曜日のうち、ここで開かれる会の無い日", () => {
		expect(
			vacantDays(
				[
					event({}),
					// よそのハコで開く会は、ここの予定ではない
					event({
						id: "b",
						startsAt: "2026-12-15T10:00:00.000Z",
						endsAt: null,
						space: { handle: "other", name: "よそ", kind: "space" },
					}),
				],
				"curry_shop",
				"0123",
				[],
				now,
				4,
			),
		).toEqual(["2026-12-13", "2026-12-15", "2026-12-16"]);
	});
	it("何日も続く会は、かかる日すべてを埋める。曜日を決めていなければ出さない", () => {
		expect(
			vacantDays(
				[
					event({
						allDay: true,
						startsAt: "2026-12-12T15:00:00.000Z",
						endsAt: "2026-12-15T15:00:00.000Z",
					}),
				],
				"curry_shop",
				"0123456",
				[],
				now,
				4,
			),
		).toEqual(["2026-12-16"]);
		expect(vacantDays([], "curry_shop", null, [], now, 4)).toEqual([]);
	});
	it("店が休み・貸切の日（予定表から控えた日）は、会が無くても空きに出さない", () => {
		expect(
			vacantDays([], "curry_shop", "0123456", ["2026-12-14"], now, 3),
		).toEqual(["2026-12-13", "2026-12-15"]);
	});
});
