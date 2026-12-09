import { describe, expect, it } from "vitest";
import {
	cellsOutline,
	innerBox,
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

// 実寸の記法（1 行目が「実寸 横 縦」）。座標は cm で書き、図の単位（30cm）に直して持つ
const KOBE = `実寸 580 366
区画 入口 0,0 104,106
区画 トイレ 104,0 294,106
区画 ホール 0,106 294,106 294,0 580,0 580,291 420,233 171,233 171,270 112,270 112,207 0,207
区画 清掃用具置場 0,207 112,270
区画 調理場 0,270 112,366
区画 バー 112,270 171,270 171,233 420,233 580,291 580,366 112,366
壁 104,0 104,106 294,106 294,0
壁 0,207 112,207 112,366
壁 0,270 112,270 高さ0
扉 0,20 0,96
扉 205,106 275,106
台 171,233 420,233 580,291 580,355 409,293 171,293 高さ106
椅子 194,203 236,203 277,203 318,203 359,203 400,203 480,225 540,247 高さ70
台 112,340 480,366 高さ94
台 112,338 480,366 高さ155-235
長椅子 302,3 397,38 席2
机 302,46 397,86 高さ45
長椅子 412,3 507,38 席2
机 412,46 507,86 高さ45
台 520,0 580,60 高さ70`;

describe("parsePlan（実寸）", () => {
	it("1 行目が「実寸 横 縦」なら cm で読む。区画は 2 点なら四角、3 点からは多角形", () => {
		const rs = rooms(KOBE);
		expect(rs.map((r) => r.name)).toEqual([
			"入口",
			"トイレ",
			"ホール",
			"清掃用具置場",
			"調理場",
			"バー",
		]);
		// 図の単位は 30cm。四角の区画も、角の点の並びで持つ
		expect(rs[0]).toMatchObject({ x: 0, y: 0, w: 104 / 30, h: 106 / 30 });
		expect(rs[0].poly).toHaveLength(4);
		expect(rs[2].poly).toHaveLength(11);
		expect(rs[2]).toMatchObject({ x: 0, y: 0, w: 580 / 30, h: 291 / 30 });
	});
	it("家具は、真ん中のある区画が持つ。浮いた台（高さ A-B）は棚", () => {
		const rs = rooms(KOBE);
		const kinds = (name: string) =>
			rs.find((r) => r.name === name)?.solids?.map((s) => s.kind);
		expect(kinds("バー")).toEqual(["counter", "counter", "shelf"]);
		expect(kinds("ホール")).toEqual([
			...Array(8).fill("seat"),
			"sofa",
			"table",
			"sofa",
			"table",
			"counter",
		]);
		expect(kinds("トイレ")).toBeUndefined();
	});
	it("高さを書いた家具は、床からの範囲（cm）を持つ。書かなければ持たない", () => {
		const rs = rooms(KOBE);
		const bar = rs.find((r) => r.name === "バー");
		expect(bar?.solids?.map((s) => s.z)).toEqual([
			[0, 106],
			[0, 94],
			[155, 235],
		]);
		const hall = rs.find((r) => r.name === "ホール");
		expect(hall?.solids?.[0].z).toEqual([0, 70]);
		expect(hall?.solids?.[8].z).toBeUndefined();
	});
	it("席数は、椅子の数と長椅子の「席N」の合計", () => {
		expect(planSeats(rooms(KOBE))).toBe(12);
	});
	it("外枠と壁は図ぜんたいで 1 つ。最初の区画が持ち、扉の所は切れている", () => {
		const [first, second] = rooms(KOBE);
		expect(second.site).toBeUndefined();
		const site = first.site;
		if (!site) throw new Error("site が無い");
		expect(site).toMatchObject({ w: 580 / 30, h: 366 / 30 });
		// 入口の扉（左の壁の 20〜96cm）で外枠が切れる
		const n = (v: number) => +(v / 30).toFixed(3);
		expect(site.frame).toContain(`M0 ${n(96)}L0 ${n(366)}`);
		expect(site.frame).toContain(`L0 ${n(20)}`);
		// トイレの扉（下の壁の 205〜275cm）で仕切りが切れる
		expect(site.walls).toContain(`L${n(205)} ${n(106)}`);
		expect(site.walls).toContain(`M${n(275)} ${n(106)}`);
		// 高さ 0 の壁は床の線だけなので、壁には引かない（区画の境目の線が出る）
		expect(site.walls).not.toContain(`${n(0)} ${n(270)}`);
	});
	it("区画の名前は、最初の点までの全部（空白を含められる）", () => {
		expect(rooms("実寸 300 300\n区画 奥の 個室 0,0 300,300")[0].name).toBe(
			"奥の 個室",
		);
	});
	it("「外形」を書くと、四角でないハコの外枠になる", () => {
		const [r] = rooms(
			"実寸 600 600\n外形 0,0 600,0 600,300 300,300 300,600 0,600\n区画 店 0,0 600,300",
		);
		expect(r.site?.frame).toBe("M0 0L20 0L20 10L10 10L10 20L0 20L0 0");
	});
	it("# の行と空の行は読み飛ばす", () => {
		expect(rooms("実寸 300 300\n\n# 手前\n区画 店 0,0 300,300")).toHaveLength(
			1,
		);
	});
	it("読めない行・はみ出した点・壁の上に無い扉は、何行目かを添えて断る", () => {
		expect(error("実寸 300 300\n区画 店 0,0 300,300\nまど 0,0 10,0")).toMatch(
			/3 行目.*まど/,
		);
		expect(error("実寸 300 300\n区画 店 0,0 301,300")).toMatch(/2 行目/);
		expect(error("実寸 300 300\n区画 店 0,0")).toMatch(/2 行目/);
		expect(error("実寸 300 300\n区画 店 0,0 300,300\n扉 50,50 90,50")).toMatch(
			/3 行目.*壁/,
		);
		expect(
			error("実寸 300 300\n区画 店 0,0 100,100\n机 200,200 250,250"),
		).toMatch(/3 行目.*区画/);
	});
	it("区画が無い・同じ名前が 2 つ・大きさや数の上限を超えたら断る", () => {
		expect(error("実寸 300 300")).toMatch(/区画/);
		expect(
			error("実寸 300 300\n区画 店 0,0 100,100\n区画 店 100,0 200,100"),
		).toMatch(/「店」/);
		expect(error("実寸 20 300\n区画 店 0,0 20,300")).toMatch(/実寸/);
		expect(error(`実寸 ${PLAN.sizeMax + 1} 300\n区画 店 0,0 300,300`)).toMatch(
			/実寸/,
		);
		const many = Array.from(
			{ length: PLAN.max + 1 },
			(_, i) => `区画 ${i} ${i * 10},0 ${i * 10 + 10},10`,
		).join("\n");
		expect(error(`実寸 300 300\n${many}`)).toMatch(/区画は/);
		const pts = Array.from({ length: PLAN.pointsMax + 1 }, (_, i) => `${i},0`);
		expect(error(`実寸 300 300\n区画 店 ${pts.join(" ")}`)).toMatch(/2 行目/);
	});
});

describe("planBox（実寸）", () => {
	it("実寸の図は、外枠の大きさをそのまま返す", () => {
		expect(planBox(rooms("実寸 600 300\n区画 店 0,0 300,300"))).toEqual({
			x: 0,
			y: 0,
			w: 20,
			h: 10,
		});
	});
});

describe("labelBox / innerBox（実寸）", () => {
	const inside = (b: { x: number; y: number; w: number; h: number }) =>
		[
			[b.x, b.y],
			[b.x + b.w, b.y],
			[b.x, b.y + b.h],
			[b.x + b.w, b.y + b.h],
		] as [number, number][];
	it("名前は区画の中で、家具に掛からない所に置く（斜めの台の裏でも）", () => {
		const bar = rooms(KOBE).find((r) => r.name === "バー");
		if (!bar) throw new Error("バーが無い");
		const b = labelBox(bar);
		// カウンター（〜293cm）と奥の作業台（338cm〜）のあいだの通路に収まる
		for (const [x, y] of inside(b)) {
			expect(y * 30).toBeGreaterThanOrEqual(293);
			expect(y * 30).toBeLessThanOrEqual(338);
			expect(x * 30).toBeGreaterThanOrEqual(112);
		}
	});
	it("テープを貼る四角は、斜めに欠けた区画でも中に収まる", () => {
		const hall = rooms(KOBE).find((r) => r.name === "ホール");
		if (!hall) throw new Error("ホールが無い");
		const b = innerBox(hall);
		expect(b.w * b.h).toBeGreaterThan(40);
		for (const [x, y] of inside(b)) {
			// トイレ・入口（左上）と、斜めのカウンターの線より下には出ない
			expect(x * 30 < 294 && y * 30 < 106).toBe(false);
			expect(y * 30).toBeLessThanOrEqual(291);
		}
	});
});
