import { SPACE_SORTS, type SpaceSort } from "./space-sort.ts";

// 絞り込みをブラウザに覚える鍵。app.html の script も同じ鍵を見ている（足したらそちらにも足す）
export const AREA_KEY = "magari-area";
export const QUERY_KEY = "magari-query";
export const WALL_KEY = "magari-wall";
export const SORT_KEY = "magari-space-sort";
// 言葉で絞った結果。開き直しても続きから見られるよう、タブを閉じるまで（sessionStorage）覚える
export const WISH_KEY = "magari-wish";
// 覚えた結果を使う間。サーバーが同じ言葉の結果を使い回す間（/api/events/match）に揃える
export const WISH_KEEP_MS = 30 * 60 * 1000;

export type WishResult = {
	wish: string;
	ids: string[];
	days: number;
	// 読んだエリア（空ならすべて）
	areas: string[];
	at: number;
};
export function parseWish(raw: string | null, now: number): WishResult | null {
	try {
		const v = JSON.parse(raw ?? "null");
		return v &&
			typeof v.wish === "string" &&
			Array.isArray(v.ids) &&
			Array.isArray(v.areas) &&
			typeof v.days === "number" &&
			now - v.at < WISH_KEEP_MS
			? v
			: null;
	} catch {
		return null;
	}
}
// 読んだエリアが、いま選んでいるエリアを含むか（すべてを読んでいれば、どう選んでも含む）
export const coversAreas = (read: string[], selected: string[]): boolean =>
	read.length === 0 ||
	(selected.length > 0 && selected.every((a) => read.includes(a)));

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
