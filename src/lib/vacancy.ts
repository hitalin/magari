// ハコの空いている日。管理者が「出す」と決めた曜日のうち、ここで開かれる会がまだ無い日。
// 見せるだけで、応募や承認は持たない（声をかける先は店の窓口。DESIGN.md の「仲介しない」）
import { dayKey, eventDays } from "./date";
import type { EventSummary } from "./types";

const DAY_MS = 86_400_000;
// 空きを出すのは、この日数ぶん先まで（ずっと先の予定は、まだ入れていないだけのことが多い）
export const VACANCY_DAYS = 60;

// フォームの値 → 保存する形。曜日（0=日〜6=土）を重ねずに並べた字。1 つも無ければ null（空きを出さない）
export function parseOpenDays(input: string): string | null {
	const days = [...new Set(input.match(/[0-6]/g) ?? [])].sort().join("");
	return days || null;
}

export function vacantDays(
	events: EventSummary[],
	handle: string,
	openDays: string | null,
	// 店が休み・貸切の日（予定表から控えた日。actors.busy_days）。会は無いが、空いてはいない
	busyDays: string[] = [],
	now = new Date(),
	days = VACANCY_DAYS,
): string[] {
	if (!openDays) return [];
	const taken = new Set([
		...events.filter((e) => e.space?.handle === handle).flatMap(eventDays),
		...busyDays,
	]);
	const today = new Date(`${dayKey(now)}T00:00:00+09:00`).getTime();
	const out: string[] = [];
	for (let i = 0; i < days; i++) {
		// JST の昼の 12 時で曜日を見る（UTC の曜日とずれない）
		const noon = new Date(today + i * DAY_MS + DAY_MS / 2);
		const key = dayKey(noon);
		if (openDays.includes(String(noon.getUTCDay())) && !taken.has(key))
			out.push(key);
	}
	return out;
}
