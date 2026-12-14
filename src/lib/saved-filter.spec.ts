import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
	AREA_KEY,
	coversAreas,
	parseAreas,
	parseSort,
	parseWall,
	parseWish,
	QUERY_KEY,
	SORT_KEY,
	WALL_DEFAULT,
	WALL_KEY,
	WISH_KEEP_MS,
	WISH_KEY,
} from "./saved-filter";

describe("覚えている絞り込みを読む", () => {
	it("エリアは JSON の配列。文字列でないものは捨てる", () => {
		expect(parseAreas('["高円寺","新宿",1]')).toEqual(["高円寺", "新宿"]);
		expect(parseAreas(null)).toEqual([]);
		expect(parseAreas("{}")).toEqual([]);
	});
	it("エリアは、以前の形（文字列 1 つ）も読める", () => {
		expect(parseAreas("高円寺")).toEqual(["高円寺"]);
	});
	it("壁の見せ方は、欠けたり壊れたりした所を既定に戻す", () => {
		expect(parseWall('{"once":true,"uploaded":false,"cols":5}')).toEqual({
			once: true,
			uploaded: false,
			cols: 5,
		});
		expect(parseWall('{"once":"yes","cols":9}')).toEqual(WALL_DEFAULT);
		expect(parseWall("こわれた")).toEqual(WALL_DEFAULT);
		expect(parseWall("null")).toEqual(WALL_DEFAULT);
		expect(parseWall(null)).toEqual(WALL_DEFAULT);
	});
	it("ハコの並べ替えは、知っているものだけ", () => {
		expect(parseSort("soon")).toBe("soon");
		expect(parseSort("なにか")).toBe("many");
		expect(parseSort(null)).toBe("many");
	});
});

describe("言葉で絞った結果", () => {
	const saved = { wish: "静かな所", ids: ["a"], days: 14, areas: [], at: 1000 };
	it("覚えてから 30 分までは戻す", () => {
		const raw = JSON.stringify(saved);
		expect(parseWish(raw, 1000 + WISH_KEEP_MS - 1)).toEqual(saved);
		expect(parseWish(raw, 1000 + WISH_KEEP_MS)).toBeNull();
	});
	it("壊れていれば戻さない", () => {
		expect(parseWish(null, 0)).toBeNull();
		expect(parseWish("{", 0)).toBeNull();
		expect(parseWish('{"wish":1}', 0)).toBeNull();
	});
	it("すべてのエリアを読んだ結果は、どのエリアを選んでも使える", () => {
		expect(coversAreas([], [])).toBe(true);
		expect(coversAreas([], ["東京"])).toBe(true);
	});
	it("エリアを絞って読んだ結果は、その中を選んでいる間だけ使える", () => {
		expect(coversAreas(["東京", "京都"], ["東京"])).toBe(true);
		expect(coversAreas(["東京"], ["東京", "京都"])).toBe(false);
		expect(coversAreas(["東京"], [])).toBe(false);
	});
});

// app.html の script は、絞り込みを戻し終わるまで一覧を隠す印を付ける。インラインなので CSP にハッシュを書いてある
describe("app.html の script", () => {
	const script = readFileSync("src/app.html", "utf8").match(
		/<script>([\s\S]*?)<\/script>/,
	)?.[1];
	it("保存に使う鍵をすべて見ている", () => {
		for (const key of [AREA_KEY, QUERY_KEY, WALL_KEY, SORT_KEY, WISH_KEY])
			expect(script).toContain(`"${key}"`);
	});
	it("CSP（vite.config.ts）のハッシュと合っている", () => {
		const hash = createHash("sha256")
			.update(script ?? "")
			.digest("base64");
		expect(readFileSync("vite.config.ts", "utf8")).toContain(
			`"sha256-${hash}"`,
		);
	});
});
