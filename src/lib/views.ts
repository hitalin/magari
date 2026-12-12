// ページと会が見られた回数。数えるのは回数だけで、誰が見たかは持たない。
// 公開のページはキャッシュから配っていて Worker を通らないので、ブラウザから知らせてもらう
import { dayKey } from "./date";

export type ViewTarget = { kind: "actor" | "event"; key: string };

// 数えるのは、ページ（/@handle）と会のページ（/e/{id}）そのものだけ
export function viewTarget(pathname: string): ViewTarget | null {
	const actor = /^\/@([a-z0-9_]+)$/.exec(pathname);
	if (actor) return { kind: "actor", key: actor[1] };
	const event = /^\/e\/([a-z0-9]+)$/.exec(pathname);
	return event ? { kind: "event", key: event[1] } : null;
}

const DAY_MS = 86_400_000;

// この 7 日と 30 日（今日を含む、JST の日付）の合計
export function sumViews(
	rows: { day: string; count: number }[],
	now = new Date(),
): { week: number; month: number } {
	const since = (days: number) =>
		dayKey(new Date(now.getTime() - (days - 1) * DAY_MS));
	const sum = (from: string) =>
		rows.reduce((n, r) => (r.day >= from ? n + r.count : n), 0);
	return { week: sum(since(7)), month: sum(since(30)) };
}

// 見たことを知らせる。同じタブで同じページを見直しても、数えるのは 1 回（印はそのタブの中だけに置く）
export function reportView(pathname: string) {
	const target = viewTarget(pathname);
	if (!target) return;
	try {
		const seen = `viewed:${pathname}`;
		if (sessionStorage.getItem(seen)) return;
		sessionStorage.setItem(seen, "1");
	} catch {
		// 置き場を使えないブラウザでは、見直しも数える
	}
	navigator.sendBeacon?.(
		"/api/views",
		new Blob([JSON.stringify(target)], { type: "application/json" }),
	);
}
