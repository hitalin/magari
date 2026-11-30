import { describe, expect, it } from "vitest";
import {
	cellsOutline,
	labelBox,
	PLAN,
	parsePlan,
	planBox,
	planOutline,
	planRooms,
	planSeats,
	roomCells,
} from "./floor-plan";

const rooms = (text: string) => {
	const r = parsePlan(text);
	if (!r.ok) throw new Error(r.error);
	return r.rooms;
};
const error = (text: string) => {
	const r = parsePlan(text);
	return r.ok ? null : r.error;
};

describe("parsePlan", () => {
	it("同じ名前の並んだ升が 1 つの区画になる（縦にも横にもまたがれる）", () => {
		expect(
			rooms(`
				カウンター カウンター 厨房
				カウンター カウンター 個室
				入口       入口       個室
			`),
		).toEqual([
			{ name: "カウンター", x: 0, y: 0, w: 2, h: 2 },
			{ name: "厨房", x: 2, y: 0, w: 1, h: 1 },
			{ name: "個室", x: 2, y: 1, w: 1, h: 2 },
			{ name: "入口", x: 0, y: 2, w: 2, h: 1 },
		]);
	});
	it("「.」は何も無い升。全角の空白でも区切れる", () => {
		expect(rooms("土間　. 縁側\n土間 . 縁側")).toEqual([
			{ name: "土間", x: 0, y: 0, w: 1, h: 2 },
			{ name: "縁側", x: 2, y: 0, w: 1, h: 2 },
		]);
	});
	it("記号で書いて、「記号 = 名前」の行で名前を付けられる", () => {
		expect(
			rooms(`
				A A B
				A A B

				A = カウンター 席
				B = 厨房
			`),
		).toEqual([
			{ name: "カウンター 席", x: 0, y: 0, w: 2, h: 2 },
			{ name: "厨房", x: 2, y: 0, w: 1, h: 2 },
		]);
	});
	it("升の名前の後ろの ○ は椅子、□ は机。区画はそのまま、升の位置で持つ", () => {
		const r = rooms(`
			A○ A○ B
			A□ A□ B
			A = テーブル席
			B = 厨房
		`);
		expect(r).toEqual([
			{
				name: "テーブル席",
				x: 0,
				y: 0,
				w: 2,
				h: 2,
				items: [
					{ kind: "seat", x: 0, y: 0 },
					{ kind: "seat", x: 1, y: 0 },
					{ kind: "table", x: 0, y: 1 },
					{ kind: "table", x: 1, y: 1 },
				],
			},
			{ name: "厨房", x: 2, y: 0, w: 1, h: 2 },
		]);
		expect(planSeats(r)).toBe(2);
	});
	it("記号を使わない名前にも付けられる。○ と □ だけの升は名前のまま", () => {
		expect(rooms("土間○ 土間")[0]).toMatchObject({
			name: "土間",
			w: 2,
			items: [{ kind: "seat", x: 0, y: 0 }],
		});
		expect(rooms("○ □").map((r) => r.name)).toEqual(["○", "□"]);
		expect(planSeats(rooms("土間 土間"))).toBe(0);
	});
	it("◎ は長椅子のうち 1 人ぶんの席。席に数える", () => {
		const r = rooms("A● A◎ A◎ A");
		expect(r[0].items?.map((i) => i.kind)).toEqual(["sofa", "bench", "bench"]);
		expect(planSeats(r)).toBe(2);
	});
	it("空なら見取り図なし", () => {
		expect(parsePlan("")).toEqual({ ok: true, rooms: [] });
		expect(parsePlan(" \n ")).toEqual({ ok: true, rooms: [] });
	});
	it("行ごとの升の数が違えば、何行目かを添えて断る", () => {
		expect(error("A A B\nA B")).toMatch(/2 行目/);
	});
	it("つながっていれば L 字でもよい。囲む範囲と、升を持つ", () => {
		expect(rooms("A A\nA B")).toEqual([
			{
				name: "A",
				x: 0,
				y: 0,
				w: 2,
				h: 2,
				cells: [
					[0, 0],
					[1, 0],
					[0, 1],
				],
			},
			{ name: "B", x: 1, y: 1, w: 1, h: 1 },
		]);
	});
	it("離れた所にある同じ名前は断る（斜めに接するだけもだめ）", () => {
		expect(error("A B A")).toMatch(/「A」/);
		expect(error("A B\nB A")).toMatch(/「A」/);
	});
	it("● は長椅子、■ はカウンター。席には数えない", () => {
		const r = rooms("A● A■ A○");
		expect(r[0].items).toEqual([
			{ kind: "sofa", x: 0, y: 0 },
			{ kind: "counter", x: 1, y: 0 },
			{ kind: "seat", x: 2, y: 0 },
		]);
		expect(planSeats(r)).toBe(1);
	});
	it("方眼・区画の数・名前の長さの上限を超えたら断る", () => {
		const row = (n: number) =>
			Array.from({ length: n }, (_, i) => `r${i}`).join(" ");
		expect(error(row(PLAN.max + 1))).not.toBeNull();
		expect(
			error(
				Array(PLAN.cols + 1)
					.fill("A")
					.join(" "),
			),
		).not.toBeNull();
		expect(
			error(
				Array(PLAN.rows + 1)
					.fill("A")
					.join("\n"),
			),
		).not.toBeNull();
		expect(error("あ".repeat(PLAN.nameMax + 1))).not.toBeNull();
		expect(error(row(PLAN.max))).toBeNull();
	});
});

describe("planRooms", () => {
	it("保存してある記法から区画を出す。無い・読めないなら空", () => {
		expect(planRooms("A A\nB B")).toHaveLength(2);
		expect(planRooms(null)).toEqual([]);
		expect(planRooms("A B A")).toEqual([]);
	});
});

describe("planBox", () => {
	it("区画ぜんぶを囲む範囲を返す（図はここだけを描く）", () => {
		expect(planBox(rooms(". A A\nB B ."))).toEqual({ x: 0, y: 0, w: 3, h: 2 });
	});
});

describe("planOutline", () => {
	it("ハコの外まわりの壁だけを返す（区画どうしの仕切りは含めない）", () => {
		// 2 升が横に並ぶ: 外まわりは 6 辺、あいだの仕切り 1 本は入らない
		const d = planOutline(rooms("A B"));
		expect(d.match(/M/g)).toHaveLength(6);
		expect(d).not.toContain("M1 0V1");
	});
	it("くぼんだ形（L 字）も外まわりをなぞる", () => {
		// 3 升の L 字: 外まわりは 8 辺
		expect(planOutline(rooms("A .\nB C")).match(/M/g)).toHaveLength(8);
	});
});

describe("roomCells / cellsOutline", () => {
	it("四角の区画も L 字の区画も、升の並びで返す", () => {
		const [a, b] = rooms("A A\nA B");
		expect(roomCells(a)).toHaveLength(3);
		expect(roomCells(b)).toEqual([[1, 1]]);
		// L 字 3 升の外まわりは 8 辺
		expect(cellsOutline(roomCells(a)).match(/M/g)).toHaveLength(8);
	});
});

describe("labelBox", () => {
	it("名前は、椅子や机の無い升のうち、いちばん大きく書ける四角に置く", () => {
		const [a] = rooms("A○ A A A\nA○ A A A");
		expect(labelBox(a)).toEqual({ x: 1, y: 0, w: 3, h: 2 });
	});
	it("L 字の区画は、中に収まる四角に置く", () => {
		const [a] = rooms("A B B\nA A A\nA = カウンター");
		expect(labelBox(a)).toEqual({ x: 0, y: 1, w: 3, h: 1 });
	});
	it("空いた升が無ければ、区画ぜんたいに置く", () => {
		const [a] = rooms("A○ A○");
		expect(labelBox(a)).toEqual({ x: 0, y: 0, w: 2, h: 1 });
	});
});
