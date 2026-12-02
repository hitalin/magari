import { error } from "@sveltejs/kit";
import { cacheLike } from "#lib/cache.ts";
import { weekAhead } from "#lib/date.ts";
import type { EventSummary } from "#lib/types.ts";
import type { PageLoad } from "./$types";

// universal load: クライアント遷移時は CDN キャッシュ済みの JSON を直接取る
export const load: PageLoad = async ({ fetch, setHeaders }) => {
	const to = weekAhead().toISOString();
	const [upcoming, open] = await Promise.all([
		// 複数日にまたがる会は、始まったあとも終わるまで日ごとに並べる
		fetch(`/api/events?${new URLSearchParams({ to, ongoing: "1" })}`),
		fetch("/api/events/open"),
	]);
	if (!upcoming.ok || !open.ok) error(500, "間の一覧を取得できませんでした");
	cacheLike(upcoming, setHeaders);
	return {
		events: (await upcoming.json()) as EventSummary[],
		open: (await open.json()) as EventSummary[],
		// 最初の 7 日ぶんの終わり。続きはここから先を取る
		to,
	};
};
