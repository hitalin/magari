import { SPACE_SORTS, type SpaceSort } from "./space-sort.ts";

// 絞り込みをブラウザに覚える鍵。app.html の script も同じ鍵を見ている（足したらそちらにも足す）
export const AREA_KEY = "magari-area";
export const QUERY_KEY = "magari-query";
export const WALL_KEY = "magari-wall";
export const SORT_KEY = "magari-space-sort";

// 壁の見せ方。once: 繰り返し開かれる会は、いちばん先の 1 枚だけ。
// uploaded: 主催が上げた画像のフライヤーだけ（自動のビラを貼らない）。cols: デスクトップでの列の数
export const WALL_COLS = [3, 4, 5];
export const WALL_DEFAULT = { once: false, uploaded: false, cols: 4 };

// 保存形式は JSON の配列。以前は文字列 1 つだったので、それも読める
export function parseAreas(raw: string | null): string[] {
	if (!raw) return [];
	try {
		const parsed = JSON.parse(raw);
		return Array.isArray(parsed)
			? parsed.filter((s) => typeof s === "string")
			: [];
	} catch {
		return [raw];
	}
}

export function parseWall(raw: string | null): typeof WALL_DEFAULT {
	try {
		const saved = JSON.parse(raw ?? "{}") ?? {};
		return {
			once: saved.once === true,
			uploaded: saved.uploaded === true,
			cols: WALL_COLS.includes(saved.cols) ? saved.cols : WALL_DEFAULT.cols,
		};
	} catch {
		return { ...WALL_DEFAULT };
	}
}

export const parseSort = (raw: string | null): SpaceSort =>
	SPACE_SORTS.find((o) => o.key === raw)?.key ?? "many";
