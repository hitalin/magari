import { error } from "@sveltejs/kit";
import { cacheLike } from "#lib/cache.ts";
import {
	currentMonth,
	gridRange,
	monthGrid,
	parseDay,
	parseMonth,
	weekOf,
	weekRange,
} from "#lib/calendar.ts";
import { dayKey } from "#lib/date.ts";
import type { EventSummary } from "#lib/types.ts";
import type { PageLoad } from "./$types";

// /calendar は今週。/calendar/2026-12-07 はその日を含む週、/calendar/2026-12 はその月、/calendar/month は今月
export const load: PageLoad = async ({ fetch, params, setHeaders }) => {
	const when = params.when ?? "";
	const ym = when === "month" ? currentMonth() : parseMonth(when);
	const day = when === "" ? dayKey(new Date()) : parseDay(when);
	if (!ym && !day) error(404, "その月や週はありません");
	const week = day ? weekOf(day) : null;
	const { from, to } = week
		? weekRange(week)
		: gridRange(ym?.year ?? 0, ym?.month ?? 0);
	const res = await fetch(
		`/api/events?${new URLSearchParams({ from: from.toISOString(), to: to.toISOString(), ongoing: "1" })}`,
	);
	if (!res.ok) error(res.status, "間の一覧を取得できませんでした");
	cacheLike(res, setHeaders);
	// 週のときの year / month は、開いた日の月（月の表示へ切り替えるときの行き先）
	const month = ym ?? parseMonth((day as string).slice(0, 7));
	return {
		...(month as { year: number; month: number }),
		week,
		grid: week ? [week] : monthGrid(ym?.year ?? 0, ym?.month ?? 0),
		events: (await res.json()) as EventSummary[],
	};
};
