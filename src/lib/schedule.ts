// 店や主催が、これからの予定をまとめて告知するための材料（/@handle/schedule）。
// 期間で会を拾い、日ごとに並べて、画像と告知文のもとにする
import { dayKey, formatDay, formatTime } from "./date";
import { eventWith } from "./share";
import type { EventSummary } from "./types";

export type ScheduleSpan = "week" | "month" | "next";
export type ScheduleRange = { from: Date; to: Date; label: string };

const DAY_MS = 86_400_000;
const jstMidnight = (key: string) => new Date(`${key}T00:00:00+09:00`);
// 12/13(日)
const shortDay = (d: Date) => {
	const [, m, day, w] = /^(\d+)月(\d+)日\((.)\)$/.exec(formatDay(d)) ?? [];
	return { date: `${m}/${day}`, weekday: w };
};
// その月の n か月先の 1 日（JST）
function monthStart(key: string, plus: number): Date {
	const at = Number(key.slice(0, 4)) * 12 + Number(key.slice(5, 7)) - 1 + plus;
	return jstMidnight(
		`${Math.floor(at / 12)}-${String((at % 12) + 1).padStart(2, "0")}-01`,
	);
}

export function scheduleRange(
	span: ScheduleSpan,
	now = new Date(),
): ScheduleRange {
	const key = dayKey(now);
	const today = jstMidnight(key);
	if (span === "week") {
		const to = new Date(today.getTime() + 7 * DAY_MS);
		const first = shortDay(today);
		const last = shortDay(new Date(to.getTime() - DAY_MS));
		return {
			from: today,
			to,
			label: `${first.date}(${first.weekday})〜${last.date}(${last.weekday})`,
		};
	}
	const from = span === "month" ? today : monthStart(key, 1);
	const to = monthStart(key, span === "month" ? 1 : 2);
	return { from, to, label: `${Number(dayKey(from).slice(5, 7))}月` };
}

export type ScheduleDay = {
	key: string;
	date: string;
	weekday: string;
	items: { id: string; time: string; title: string; with: string }[];
};

// 範囲の中に始まる会を、日ごとに（始まりの早い順で）まとめる。handle はそのページ自身（相手の名前から除く）
export function scheduleDays(
	events: EventSummary[],
	range: ScheduleRange,
	handle: string,
): ScheduleDay[] {
	const days = new Map<string, ScheduleDay>();
	const inRange = events
		.filter((e) => {
			const t = new Date(e.startsAt).getTime();
			return t >= range.from.getTime() && t < range.to.getTime();
		})
		.sort(
			(a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
		);
	for (const e of inRange) {
		const key = dayKey(e.startsAt);
		let day = days.get(key);
		if (!day) {
			day = { key, ...shortDay(new Date(e.startsAt)), items: [] };
			days.set(key, day);
		}
		day.items.push({
			id: e.id,
			time: e.allDay ? "終日" : formatTime(e.startsAt),
			title: e.title,
			with: eventWith(e, handle),
		});
	}
	return [...days.values()];
}

// X や Misskey に貼る告知文。1 行に 1 つの会、最後にページの URL
export function scheduleText(
	name: string,
	label: string,
	days: ScheduleDay[],
	url: string,
): string {
	return [
		`${name} ${label}の予定`,
		...days.flatMap((d) =>
			d.items.map((i) => `${d.date}(${d.weekday}) ${i.time} ${i.title}`),
		),
		url,
	].join("\n");
}
