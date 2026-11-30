// 間取り（見取り図）。ハコの中を升目に分け、同じ名前の並んだ升を 1 つの区画として書く（CSS の grid-template-areas と同じ書き方）:
//
//   カウンター カウンター 厨房
//   カウンター カウンター 個室
//   入口       入口       個室
//
// 長い名前は記号で書いて、下に「A = カウンター」の行で名前を付けてもよい。「.」は何も無い升。
// 区画は四角でなくてもよい（L 字など）。同じ名前の升が、縦か横でつながっていること。
// 升の名前の後ろに 1 字付けると、その升に家具を描く（「A○ A□ A○」）。区画の形は変わらない:
//   ○ 椅子（席） / □ 机 / ● 長椅子（ソファ） / ◎ 長椅子のうち 1 人ぶんの席 / ■ カウンター（台）。
//   長椅子（● と ◎）とカウンターは、隣り合う升がつながって 1 つの形になる。席数に数えるのは ○ と ◎。
// 保存するのはこの記法のまま（actors.floor_plan）。画面の描画（FloorPlan.svelte）、編集のプレビュー、保存時の検証で共有する（純粋関数）。

// 升に置いた家具。位置は升
export type PlanItem = {
	kind: "seat" | "table" | "sofa" | "bench" | "counter";
	x: number;
	y: number;
};

export type Cell = [x: number, y: number];
export type Box = { x: number; y: number; w: number; h: number };

// 区画。x・y・w・h は囲む範囲（升の数）。四角でない区画だけ、升の並び（cells）を持つ。items は中の家具（無ければ持たない）
export type Room = Box & { name: string; cells?: Cell[]; items?: PlanItem[] };

const MARKS: Record<string, PlanItem["kind"]> = {
	"○": "seat",
	"□": "table",
	"●": "sofa",
	"◎": "bench",
	"■": "counter",
};

const keyOf = (x: number, y: number) => `${x},${y}`;

// 升目の大きさ、区画の数、名前の長さ、記法ぜんたいの長さの上限
export const PLAN = { cols: 24, rows: 16, max: 20, nameMax: 30, textMax: 2000 };

export function parsePlan(
	text: string,
): { ok: true; rooms: Room[] } | { ok: false; error: string } {
	const fail = (error: string) => ({ ok: false as const, error });
	if (text.length > PLAN.textMax)
		return fail(`間取りが長すぎます（${PLAN.textMax} 文字まで）`);
	const names = new Map<string, string>();
	const grid: { cells: string[]; line: number }[] = [];
	text.split("\n").forEach((raw, i) => {
		const line = raw.trim();
		if (!line) return;
		const legend = /^(\S+)\s*=\s*(.+)$/.exec(line);
		if (legend) names.set(legend[1], legend[2].trim());
		else grid.push({ cells: line.split(/[\s　]+/), line: i + 1 });
	});
	if (!grid.length) return { ok: true, rooms: [] };
	const cols = grid[0].cells.length;
	if (cols > PLAN.cols || grid.length > PLAN.rows)
		return fail(`間取りは横 ${PLAN.cols} 升、縦 ${PLAN.rows} 升までです`);
	const uneven = grid.find((r) => r.cells.length !== cols);
	if (uneven)
		return fail(
			`${uneven.line} 行目の升の数が違います（${cols} 個のはずが ${uneven.cells.length} 個）`,
		);

	// 区画ごとに、升を囲む範囲と升の数を集める
	const found = new Map<string, Room & { all: Cell[] }>();
	grid.forEach((row, y) => {
		row.cells.forEach((cell, x) => {
			if (cell === ".") return;
			// 後ろの ○・□ は椅子・机。その 1 字だけの升は、区画の名前として読む
			const mark = cell.length > 1 ? MARKS[cell.slice(-1)] : undefined;
			const key = mark ? cell.slice(0, -1) : cell;
			const name = names.get(key) ?? key;
			let r = found.get(name);
			if (!r) {
				r = { name, x, y, w: 1, h: 1, all: [] };
				found.set(name, r);
			}
			if (mark) {
				r.items ??= [];
				r.items.push({ kind: mark, x, y });
			}
			r.all.push([x, y]);
			const right = Math.max(r.x + r.w, x + 1);
			const bottom = Math.max(r.y + r.h, y + 1);
			r.x = Math.min(r.x, x);
			r.y = Math.min(r.y, y);
			r.w = right - r.x;
			r.h = bottom - r.y;
		});
	});
	if (found.size > PLAN.max)
		return fail(`間取りの区画は ${PLAN.max} 個までです`);
	const rooms: Room[] = [];
	for (const { all, ...r } of found.values()) {
		if (r.name.length > PLAN.nameMax)
			return fail(`区画の名前が長すぎます（${PLAN.nameMax} 文字まで）`);
		// 最初の升から縦横にたどって、ぜんぶの升に届かなければ、離れた所に同じ名前がある
		const left = new Set(all.map(([x, y]) => keyOf(x, y)));
		const queue: Cell[] = [all[0]];
		left.delete(keyOf(...all[0]));
		for (const [x, y] of queue)
			for (const [nx, ny] of [
				[x + 1, y],
				[x - 1, y],
				[x, y + 1],
				[x, y - 1],
			] as Cell[])
				if (left.delete(keyOf(nx, ny))) queue.push([nx, ny]);
		if (left.size)
			return fail(
				`「${r.name}」が離れた所にもあります。同じ名前の升は、縦か横につなげてください`,
			);
		// 囲む範囲が升で埋まっていれば四角。そうでなければ升の並びを持つ
		rooms.push(all.length === r.w * r.h ? r : { ...r, cells: all });
	}
	return { ok: true, rooms };
}

// 保存してある記法から区画を出す。無い・読めない（上限を変えた後の古い値など）なら空
export function planRooms(text: string | null): Room[] {
	const r = parsePlan(text ?? "");
	return r.ok ? r.rooms : [];
}

// 席の数（図に置いた椅子と、長椅子の席の数）
export const planSeats = (rooms: Room[]): number =>
	rooms.reduce(
		(n, r) =>
			n +
			(r.items?.filter((i) => i.kind === "seat" || i.kind === "bench").length ??
				0),
		0,
	);

// 区画ぜんぶを囲む範囲。図はここだけを描く
export function planBox(rooms: Room[]): {
	x: number;
	y: number;
	w: number;
	h: number;
} {
	const x = Math.min(...rooms.map((r) => r.x));
	const y = Math.min(...rooms.map((r) => r.y));
	return {
		x,
		y,
		w: Math.max(...rooms.map((r) => r.x + r.w)) - x,
		h: Math.max(...rooms.map((r) => r.y + r.h)) - y,
	};
}

// 区画の升。四角の区画は、囲む範囲をそのまま升にする
export function roomCells(r: Room): Cell[] {
	if (r.cells) return r.cells;
	const out: Cell[] = [];
	for (let y = r.y; y < r.y + r.h; y++)
		for (let x = r.x; x < r.x + r.w; x++) out.push([x, y]);
	return out;
}

// 升のかたまりの外まわり（SVG の path）。升のある所と無い所の境目を、升の辺ごとに引く
export function cellsOutline(cells: Cell[]): string {
	const filled = new Set(cells.map(([x, y]) => keyOf(x, y)));
	const out: string[] = [];
	for (const [x, y] of cells) {
		if (!filled.has(keyOf(x, y - 1))) out.push(`M${x} ${y}H${x + 1}`);
		if (!filled.has(keyOf(x, y + 1))) out.push(`M${x} ${y + 1}H${x + 1}`);
		if (!filled.has(keyOf(x - 1, y))) out.push(`M${x} ${y}V${y + 1}`);
		if (!filled.has(keyOf(x + 1, y))) out.push(`M${x + 1} ${y}V${y + 1}`);
	}
	return out.join("");
}

// ハコの外まわりの壁。ロゴの ◱ と同じく、外枠は仕切りより太く描くために分けて持つ
export const planOutline = (rooms: Room[]): string =>
	cellsOutline(rooms.flatMap(roomCells));

// 名前が四角に収まる字の大きさ（升の数）
export function labelSize(name: string, box: { w: number; h: number }): number {
	return Math.max(
		0.2,
		Math.min(0.5, box.h * 0.45, (box.w * 0.8) / Math.max(1, [...name].length)),
	);
}

// 升のかたまりの中に収まる四角のうち、score がいちばん高いもの（同点なら広いもの）
function bestBox(cells: Cell[], score: (b: Box) => number): Box {
	const has = new Set(cells.map(([x, y]) => keyOf(x, y)));
	let best: Box = { x: cells[0][0], y: cells[0][1], w: 1, h: 1 };
	let bestScore = Number.NEGATIVE_INFINITY;
	for (const [x, y] of cells) {
		let w = Number.POSITIVE_INFINITY;
		for (let h = 1; has.has(keyOf(x, y + h - 1)); h++) {
			let n = 0;
			while (n < w && has.has(keyOf(x + n, y + h - 1))) n++;
			w = n;
			const box = { x, y, w, h };
			const s = score(box);
			if (s > bestScore || (s === bestScore && w * h > best.w * best.h)) {
				best = box;
				bestScore = s;
			}
		}
	}
	return best;
}

// 区画の名前を置く四角。家具の無い升のうち、いちばん大きく書ける所。空いた升が無ければ区画の中のどこか
export function labelBox(r: Room): Box {
	const cells = roomCells(r);
	const taken = new Set(r.items?.map((i) => keyOf(i.x, i.y)));
	const free = cells.filter(([x, y]) => !taken.has(keyOf(x, y)));
	return bestBox(free.length ? free : cells, (b) => labelSize(r.name, b));
}

// 区画の中に収まる、いちばん広い四角（ガムテープを貼る所）
export const innerBox = (r: Room): Box =>
	r.cells ? bestBox(r.cells, (b) => b.w * b.h) : r;
