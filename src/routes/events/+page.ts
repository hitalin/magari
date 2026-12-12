import { error } from "@sveltejs/kit";
import { cacheLike } from "#lib/cache.ts";
import { weekAhead } from "#lib/date.ts";
import type { Tag } from "#lib/tags.ts";
import type { EventSummary } from "#lib/types.ts";
import type { PageLoad } from "./$types";

// universal load: クライアント遷移時は CDN キャッシュ済みの JSON を直接取る
export const load: PageLoad = async ({ fetch, setHeaders, url }) => {
	const to = weekAhead().toISOString();
	// タグ（団体）で絞るときは、サーバーで絞ったものを取る
	const group = url.searchParams.get("group");
	// タグの会はまばらなので、7 日ずつ足さずに、この先をまとめて取る（空の週で止まらないように）
	const range: Record<string, string> = group ? { group } : { to };
	const [upcoming, open, tags] = await Promise.all([
		// 複数日にまたがる会は、始まったあとも終わるまで日ごとに並べる
		fetch(`/api/events?${new URLSearchParams({ ongoing: "1", ...range })}`),
		fetch(
			`/api/events/open?${new URLSearchParams(group ? { group } : undefined)}`,
		),
		fetch("/api/groups"),
	]);
	if (upcoming.status === 404) error(404, "そのタグはありません");
	if (!upcoming.ok || !open.ok || !tags.ok)
		error(500, "間の一覧を取得できませんでした");
	cacheLike(upcoming, setHeaders);
	return {
		events: (await upcoming.json()) as EventSummary[],
		open: (await open.json()) as EventSummary[],
		tags: (await tags.json()) as Tag[],
		group,
		// 最初の 7 日ぶんの終わり。続きはここから先を取る
		to,
	};
};
