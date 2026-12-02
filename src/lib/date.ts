const TZ = "Asia/Tokyo";
const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];
const EN_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const fmt = new Intl.DateTimeFormat("en-US", {
	timeZone: TZ,
	year: "numeric",
	month: "2-digit",
	day: "2-digit",
	hour: "2-digit",
	minute: "2-digit",
	hourCycle: "h23",
	weekday: "short",
});

function jst(input: Date | string) {
	const d = typeof input === "string" ? new Date(input) : input;
	const p: Record<string, string> = {};
	for (const part of fmt.formatToParts(d)) p[part.type] = part.value;
	return {
		year: Number(p.year),
		month: Number(p.month),
		day: Number(p.day),
		hour: p.hour,
		minute: p.minute,
		weekday: EN_WEEKDAYS.indexOf(p.weekday),
	};
}

const pad2 = (n: number) => String(n).padStart(2, "0");

export function dayKey(input: Date | string): string {
	const { year, month, day } = jst(input);
	return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function formatDay(input: Date | string): string {
	const { month, day, weekday } = jst(input);
	return `${month}月${day}日(${WEEKDAYS[weekday]})`;
}

export function formatTime(input: Date | string): string {
	const { hour, minute } = jst(input);
	return `${hour}:${minute}`;
}

export function formatTimeRange(
	start: Date | string,
	end: Date | string | null | undefined,
): string {
	return end ? `${formatTime(start)}〜${formatTime(end)}` : formatTime(start);
}

const DAY_MS = 86_400_000;

// 会がかかる日（JST の日付）。丸 1 日より長い会だけを複数日とみなす（夜通しの会は、始まった日だけ）。
// 終日の会の終わりは次の日の 0 時なので、その日は数えない
export function eventDays(e: {
	startsAt: Date | string;
	endsAt: Date | string | null;
}): string[] {
	const first = dayKey(e.startsAt);
	if (!e.endsAt) return [first];
	const end = new Date(e.endsAt).getTime();
	if (end - new Date(e.startsAt).getTime() <= DAY_MS) return [first];
	const last = dayKey(new Date(end - 1));
	const days: string[] = [];
	for (
		let t = Date.parse(`${first}T00:00:00Z`);
		days.length < 366;
		t += DAY_MS
	) {
		const k = new Date(t).toISOString().slice(0, 10);
		days.push(k);
		if (k >= last) break;
	}
	return days;
}

// 一覧の行の時刻の欄（上の段、下の段）。複数日にまたがる会は、その日（day）の時刻と、いつまでか（「〜12/7」）
export function formatRowTime(
	e: { startsAt: string; endsAt: string | null; allDay: boolean },
	day?: string,
): [string, string | null] {
	const days = eventDays(e);
	const last = days[days.length - 1];
	if (days.length === 1 || !e.endsAt)
		return e.allDay
			? ["終日", null]
			: [
					formatTime(e.startsAt),
					e.endsAt && e.endsAt !== e.startsAt
						? `〜${formatTime(e.endsAt)}`
						: null,
				];
	const d = day ?? days[0];
	const until =
		d === last
			? null
			: `〜${Number(last.slice(5, 7))}/${Number(last.slice(8))}`;
	if (e.allDay) return ["終日", until];
	if (d === days[0]) return [formatTime(e.startsAt), until];
	return [d === last ? `〜${formatTime(e.endsAt)}` : "終日", until];
}

// 「11月8日(日) 19:00〜22:00」「11月6日(金) 終日」。共有文やページ見出しで使う。
// 複数日にまたがる会は「12月5日(土)〜12月7日(月)」「12月5日(土) 10:00〜12月6日(日) 18:00」
export function formatWhen(e: {
	startsAt: Date | string;
	endsAt: Date | string | null;
	allDay: boolean;
}): string {
	const days = eventDays(e);
	if (days.length > 1 && e.endsAt)
		return e.allDay
			? `${formatDay(e.startsAt)}〜${formatDay(`${days[days.length - 1]}T00:00:00+09:00`)}`
			: `${formatDay(e.startsAt)} ${formatTime(e.startsAt)}〜${formatDay(e.endsAt)} ${formatTime(e.endsAt)}`;
	if (e.allDay) return `${formatDay(e.startsAt)} 終日`;
	const sameTime =
		e.endsAt && new Date(e.endsAt).getTime() === new Date(e.startsAt).getTime();
	return `${formatDay(e.startsAt)} ${formatTimeRange(e.startsAt, sameTime ? null : e.endsAt)}`;
}

// 一覧の「この先 1 週間」の終わり。次の正時に丸める（ミリ秒まで入れると URL が毎回変わり、キャッシュに載らない）
export function weekAhead(now = new Date()): Date {
	const HOUR = 3_600_000;
	return new Date(Math.ceil((now.getTime() + 7 * 24 * HOUR) / HOUR) * HOUR);
}

// 一覧をさかのぼるときの、n 回目（0 始まり）の 7 日ぶんの範囲。日付の境目（JST）で切って、URL をキャッシュに載せる。
// 最初の回だけは今日すでに始まった会も含めるので、終わりを次の正時にする
export function weekBack(
	n: number,
	now = new Date(),
): { from: Date; to: Date } {
	const HOUR = 3_600_000;
	const WEEK = 7 * 24 * HOUR;
	const today = new Date(`${dayKey(now)}T00:00:00+09:00`).getTime();
	return {
		from: new Date(today - (n + 1) * WEEK),
		to:
			n === 0
				? new Date(Math.ceil(now.getTime() / HOUR) * HOUR)
				: new Date(today - n * WEEK),
	};
}
