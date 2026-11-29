import { describe, expect, it } from "vitest";
import { allDayOpenAt } from "./open-now.ts";

const at = (hm: string) => new Date(`2026-11-29T${hm}:00+09:00`);
const store = { hours: ["18:00", "23:00"] } as const;

describe("allDayOpenAt", () => {
	it("営業時間の分からない場の終日の会は、一日じゅう開いている", () => {
		expect(allDayOpenAt("24時間たまり場", undefined, at("04:00"))).toBe(true);
	});

	it("営業時間のある店の終日の会は、営業時間のあいだだけ開いている", () => {
		expect(allDayOpenAt("読書バー", store, at("17:59"))).toBe(false);
		expect(allDayOpenAt("読書バー", store, at("18:00"))).toBe(true);
		expect(allDayOpenAt("読書バー", store, at("22:59"))).toBe(true);
		expect(allDayOpenAt("読書バー", store, at("23:00"))).toBe(false);
	});

	it("24:00 までの店は、日付が変わるまで開いている", () => {
		const late = { hours: ["19:00", "24:00"] } as const;
		expect(allDayOpenAt("交流バー", late, at("23:59"))).toBe(true);
	});

	it("昼の会は昼の営業時間で見る。昼の時間が分からない店では、開いているとは言わない", () => {
		const title = "質問ある？[昼スイシさん]";
		expect(allDayOpenAt(title, store, at("14:00"))).toBe(false);
		expect(allDayOpenAt(title, store, at("19:00"))).toBe(false);
		const withDay = { ...store, dayHours: ["13:00", "17:00"] } as const;
		expect(allDayOpenAt(title, withDay, at("14:00"))).toBe(true);
		expect(allDayOpenAt(title, withDay, at("19:00"))).toBe(false);
	});

	it("題に時刻が書かれていれば、店の営業時間よりそちらで見る", () => {
		const title = "コラボカフェ[12:00-16:00]";
		expect(allDayOpenAt(title, store, at("13:00"))).toBe(true);
		expect(allDayOpenAt(title, store, at("19:00"))).toBe(false);
		expect(allDayOpenAt(title, undefined, at("19:00"))).toBe(false);
	});
});
