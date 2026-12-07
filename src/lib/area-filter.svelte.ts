import {
	AREA_KEY,
	parseAreas,
	parseSort,
	parseWall,
	QUERY_KEY,
	SORT_KEY,
	WALL_DEFAULT,
	WALL_KEY,
} from "./saved-filter.ts";
import { matchesQuery } from "./search.ts";
import type { SpaceSort } from "./space-sort.ts";

// 選んでいるエリアと検索語。絞り込みはナビのすぐ下（+layout.svelte）に 1 つだけ置き、イベントの各ページとハコで同じ選択を使う。
// 書き換えるのはブラウザだけ（サーバーでは空のまま）
export const areaFilter = $state({ value: [] as string[], query: "" });
// フライヤーの壁の見せ方と、ハコの並べ替え。ページを移っても残るよう、ここに置く
export const wallView = $state({ ...WALL_DEFAULT });
export const spaceSort = $state({ value: "many" as SpaceSort });

// ブラウザに覚えたものを戻す。開いた直後に 1 度だけ（+layout.svelte）
export function restoreFilters() {
	try {
		areaFilter.value = parseAreas(localStorage.getItem(AREA_KEY));
		areaFilter.query = localStorage.getItem(QUERY_KEY) ?? "";
		Object.assign(wallView, parseWall(localStorage.getItem(WALL_KEY)));
		spaceSort.value = parseSort(localStorage.getItem(SORT_KEY));
	} catch {
		// 読めないブラウザでは、何も選んでいない形のまま
	}
}

// 変わるたびに覚える。既定のままのものは消す（app.html の script が、鍵があるかどうかで一覧を隠すかを決める）
export function saveFilters() {
	const entries: [string, string | false][] = [
		[AREA_KEY, areaFilter.value.length > 0 && JSON.stringify(areaFilter.value)],
		[QUERY_KEY, areaFilter.query.trim() && areaFilter.query],
		[
			WALL_KEY,
			JSON.stringify(wallView) !== JSON.stringify(WALL_DEFAULT) &&
				JSON.stringify(wallView),
		],
		[SORT_KEY, spaceSort.value !== "many" && spaceSort.value],
	];
	try {
		for (const [key, value] of entries)
			if (value) localStorage.setItem(key, value);
			else localStorage.removeItem(key);
	} catch {
		// 保存できなくても、開いているあいだは選んだまま
	}
}

export const inArea = <T extends { area: string | null }>(items: T[]): T[] =>
	areaFilter.value.length
		? items.filter((i) => i.area !== null && areaFilter.value.includes(i.area))
		: items;

// text は検索にかける項目（search.ts の eventText / spaceText）
export const inQuery = <T>(
	items: T[],
	text: (item: T) => (string | null | undefined)[],
): T[] =>
	areaFilter.query.trim()
		? items.filter((i) => matchesQuery(areaFilter.query, text(i)))
		: items;

// 絞った結果が空のときの題。検索語があればそれを、無ければ fallback
export const emptyTitle = (fallback: string): string =>
	areaFilter.query.trim()
		? `「${areaFilter.query.trim()}」は見つかりませんでした。`
		: fallback;
