import { describe, expect, it } from "vitest";
import {
	BATCH,
	type ClefInput,
	type ClefOutput,
	matchEvents,
	matchRequests,
	type Readable,
} from "./match.ts";

const now = new Date("2026-12-15T12:00:00+09:00");
const event = (n: number, over: Partial<Readable> = {}): Readable => ({
	id: `id-${n}`,
	title: `会 ${n}`,
	description: null,
	startsAt: "2026-12-19T19:00:00+09:00",
	endsAt: "2026-12-19T22:00:00+09:00",
	allDay: false,
	area: "高円寺",
	locationName: null,
	onlineUrl: null,
	feeText: null,
	space: null,
	hosts: [],
	...over,
});
type State = {
	calendar: string;
	wish: string;
	events: Record<string, string>[];
};

describe("matchRequests", () => {
	it("会を BATCH 件ずつに分け、1 件につき 1 つの問いにする", () => {
		const events = Array.from({ length: BATCH + 3 }, (_, i) => event(i));
		const reqs = matchRequests("静かに飲みたい", events, now);
		expect(reqs.map((r) => Object.keys(r.questions).length)).toEqual([
			BATCH,
			3,
		]);
		expect(Object.keys(reqs[1].questions)[0]).toBe(`e${BATCH}`);
		expect((reqs[1].state as State).events[0].key).toBe(`e${BATCH}`);
	});

	it("言葉・今日の日付と、会の日時・場所・主催・料金を渡す", () => {
		const [req] = matchRequests(
			"週末に無料で行ける所",
			[
				event(0, {
					title: "読書会",
					feeText: "無料",
					space: { handle: "bar", name: "読書バー", kind: "space" },
					hosts: [{ handle: "a", name: "あおい", kind: "person" }],
				} as Partial<Readable>),
			],
			now,
		);
		const state = req.state as State;
		expect(state.wish).toBe("週末に無料で行ける所");
		expect(state.calendar).toBe(
			"今日は12月15日(火)、明日は12月16日(水)、今週末は12月19日(土)と12月20日(日)",
		);
		expect(state.events[0]).toEqual({
			key: "e0",
			title: "読書会",
			when: "12月19日(土) 19:00〜22:00",
			where: "高円寺 読書バー",
			by: "あおい",
			fee: "無料",
		});
	});

	it("土曜なら今週末は今日と明日、日曜なら今日だけ", () => {
		const calendar = (iso: string) =>
			(matchRequests("x", [event(0)], new Date(iso))[0].state as State)
				.calendar;
		expect(calendar("2026-12-19T12:00:00+09:00")).toContain(
			"今週末は12月19日(土)と12月20日(日)",
		);
		expect(calendar("2026-12-20T12:00:00+09:00")).toContain(
			"今週末は12月20日(日)",
		);
	});

	it("紹介文は頭だけ渡す", () => {
		const [req] = matchRequests(
			"x",
			[event(0, { description: "あ".repeat(1000) })],
			now,
		);
		expect((req.state as State).events[0].about.length).toBeLessThan(200);
	});
});

describe("matchEvents", () => {
	const events = Array.from({ length: BATCH + 2 }, (_, i) => event(i));
	const noul = (v: number) => ({ type: "noul" as const, noul: v });
	const out = (answers: ClefOutput["answers"]): ClefOutput => ({ answers });

	it("合うと読んだ会の ID だけを返す", async () => {
		const runner = async (input: ClefInput) =>
			out(
				Object.fromEntries(
					Object.keys(input.questions).map((k) => [
						k,
						noul(k === "e1" || k === `e${BATCH}` ? 0.9 : 0.1),
					]),
				),
			);
		expect(await matchEvents(runner, "x", events, now)).toEqual({
			ids: ["id-1", `id-${BATCH}`],
			complete: true,
		});
	});

	it("読めなかった束は、半分に割ってもう一度読む", async () => {
		const sizes: number[] = [];
		const runner = async (input: ClefInput) => {
			const keys = Object.keys(input.questions);
			sizes.push(keys.length);
			if (keys.length === BATCH) throw new Error("3043");
			// 割った束の state には、その束の会だけが載る
			expect((input.state as State).events.map((e) => e.key)).toEqual(keys);
			return out(Object.fromEntries(keys.map((k) => [k, noul(0.9)])));
		};
		const result = await matchEvents(runner, "x", events, now);
		expect(sizes.sort()).toEqual([2, BATCH, BATCH / 2, BATCH / 2].sort());
		expect(result?.ids).toHaveLength(BATCH + 2);
		expect(result?.complete).toBe(true);
	});

	it("割っても読めなかった束があれば、読めたぶんだけ返す", async () => {
		const runner = async (input: ClefInput) => {
			if ("e0" in input.questions) throw new Error("3043");
			return out(
				Object.fromEntries(
					Object.keys(input.questions).map((k) => [k, noul(0.8)]),
				),
			);
		};
		const result = await matchEvents(runner, "x", events, now);
		expect(result?.complete).toBe(false);
		expect(result?.ids).not.toContain("id-0");
		expect(result?.ids).toContain(`id-${BATCH}`);
	});

	it("どの束も読めなければ null", async () => {
		const runner = async () => {
			throw new Error("limit");
		};
		expect(await matchEvents(runner, "x", events, now)).toBeNull();
	});

	it("会が無ければ、読まずに空を返す", async () => {
		const runner = async () => {
			throw new Error("呼ばれない");
		};
		expect(await matchEvents(runner, "x", [], now)).toEqual({
			ids: [],
			complete: true,
		});
	});
});
