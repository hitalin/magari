import { dayKey } from "#lib/date.ts";
import { type StoreHours, storeHoursFor } from "./import/normalize.ts";

// 題に書かれた「12:00-16:00」。分まで書かれた対だけを時刻として読む（「第2-3回」などを拾わない）
const TITLE_RANGE =
	/(\d{1,2})[:：](\d{2})\s*[-〜~ー–−]\s*(\d{1,2})[:：](\d{2})/;

// 終日の会が、その時刻に開いているか。終日と書かれていても、たいていは店の営業時間のあいだだけ開いている。
// 題に時刻があればその時間、無ければ店の営業時間で見る。営業時間の分からない場の会だけを、一日じゅう開いているものとして扱う。
// 昼の会なのに昼の営業時間が分からない店では、開いているとは言わない
export function allDayOpenAt(
	title: string,
	store: StoreHours | undefined,
	now: Date,
): boolean {
	const dayStart = new Date(`${dayKey(now)}T00:00:00+09:00`);
	const m = TITLE_RANGE.exec(title);
	if (m) {
		const min = (h: string, mi: string) =>
			dayStart.getTime() + (+h * 60 + +mi) * 60_000;
		return min(m[1], m[2]) <= now.getTime() && now.getTime() < min(m[3], m[4]);
	}
	if (!store) return true;
	const slot = storeHoursFor(title, dayStart, store);
	return !!slot && slot.start <= now && now < slot.end;
}
