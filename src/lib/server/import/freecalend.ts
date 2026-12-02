// フリカレ（freecalend.com）の公開カレンダーを読む。iCal が無いので、ページの JS が叩く
// POST /open/data を同じ形で呼ぶ。1 日 1 枠（題だけ）で、iCal の終日予定に見立てて返す。
import type { IcsCalendar, IcsEvent } from "./ics";

const JST_OFFSET_MS = 9 * 3_600_000;
const DAY_MS = 86_400_000;
// 「変更なし」判定に使う版番号。古い値を送ると現在のデータが set で返る
const STALE_VERSION = "1602144014";

// 取りに行く先の人が、何者で、どこに言えば止まるかを辿れるようにする
export const IMPORTER_UA = "magari.cc importer (+https://magari.cc/owners)";

export function freecalendMemNo(url: string): string | null {
	return /freecalend\.com\/open\/mem(\d+)/.exec(url)?.[1] ?? null;
}

// from〜to を含む月（JST）の一覧
export function monthsBetween(
	from: Date,
	to: Date,
): { y: number; m: number }[] {
	const out: { y: number; m: number }[] = [];
	const f = new Date(from.getTime() + JST_OFFSET_MS);
	const t = new Date(to.getTime() + JST_OFFSET_MS);
	let y = f.getUTCFullYear();
	let m = f.getUTCMonth() + 1;
	while (
		y < t.getUTCFullYear() ||
		(y === t.getUTCFullYear() && m <= t.getUTCMonth() + 1)
	) {
		out.push({ y, m });
		if (++m > 12) {
			m = 1;
			y++;
		}
	}
	return out;
}

// POST /open/data の本文。keys は JSON を 2 重に URL エンコードしたもの（ページの JS と同じ）
export function buildFreecalendBody(
	memNo: string,
	months: { y: number; m: number }[],
): string {
	const ok = [[`ok-${memNo}-all-r-cald`, true]];
	const data: unknown[] = [];
	for (const { y, m } of months) {
		data.push([
			`cald-${memNo}-${y}-${m}`,
			STALE_VERSION,
			STALE_VERSION,
			ok,
			[],
		]);
		for (let d = 1; d <= 31; d++)
			data.push([
				`cald-${memNo}-${y}-${m}-${d}`,
				STALE_VERSION,
				STALE_VERSION,
				ok,
				[],
			]);
	}
	const keys = encodeURIComponent(encodeURIComponent(JSON.stringify({ data })));
	return `target_mem_no=${memNo}&version=3&mem_no=0&keys=${keys}&dokisuru=true&fversion=-1`;
}

// 時刻だけの行（18-23、17:30-22:30、18:30~）。2 部制は ／ で並ぶ
const TIME = /^(\d{1,2})(?::(\d{2}))?\s*[-~〜]\s*(?:(\d{1,2})(?::(\d{2}))?)?$/;
// 1 つのカレンダーに何店かを書く店が、行の終わりに付ける店の札（＜浜松町＞）
const SHOP = /\s*＜(.+?)＞\s*$/;

type Slot = { shop: string | null; lines: string[]; times: string[] };

// 1 日の枠を会に分ける。店の札で分けるときは、札の行までがその店の会の題で、続く時刻の行がその時間。
// 分けないときは、枠ぜんぶで 1 つの会
function splitDay(text: string, byShop: boolean): Slot[] {
	const slots: Slot[] = byShop ? [] : [{ shop: null, lines: [], times: [] }];
	let pending: string[] = [];
	for (const raw of text.split("\n")) {
		const line = raw.trim();
		if (!line) continue;
		const last = slots.at(-1);
		const tag = byShop ? SHOP.exec(line) : null;
		if (line.split("／").every((t) => TIME.test(t.trim())))
			last?.times.push(line);
		else if (tag) {
			slots.push({
				shop: tag[1],
				lines: [...pending, line.slice(0, tag.index)],
				times: [],
			});
			pending = [];
		} else if (byShop) pending.push(line);
		else last?.lines.push(line);
	}
	// 札のあとに残った行は、最後の会の続き
	slots.at(-1)?.lines.push(...pending);
	return slots;
}

// 応答は [["set", "<JSON 文字列>", 版, null, "e"], ["get", key, 版, "noexs"], ["none", ...]] の配列。
// set の中身は ["hda","on","cald-{mem}-{y}-{m}-{d}", [[y, m, d, ...], 題, null, 祝日名, ...]]
// shop を渡すと、その札の付いた会だけを返す
export function parseFreecalendResponse(
	text: string,
	memNo: string,
	shop?: string,
): IcsCalendar {
	const events: IcsEvent[] = [];
	const entries = JSON.parse(text) as unknown[];
	for (const entry of entries) {
		if (
			!Array.isArray(entry) ||
			entry[0] !== "set" ||
			typeof entry[1] !== "string"
		)
			continue;
		const inner = JSON.parse(entry[1]) as unknown[];
		const key = inner[2];
		const day = inner[3];
		if (
			typeof key !== "string" ||
			!Array.isArray(day) ||
			!Array.isArray(day[0])
		)
			continue;
		const m = new RegExp(`^cald-${memNo}-(\\d{4})-(\\d{1,2})-(\\d{1,2})$`).exec(
			key,
		);
		if (!m) continue;
		if (typeof day[1] !== "string") continue;
		const dayStart = Date.UTC(+m[1], +m[2] - 1, +m[3]) - JST_OFFSET_MS;
		const uid = `freecalend-${memNo}-${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
		const slots = splitDay(day[1], shop !== undefined).filter(
			(s) => s.shop === (shop ?? null),
		);
		for (const [i, slot] of slots.entries()) {
			const html = slot.lines.join(" ");
			const summary = html.replace(/<[^>]+>/g, "").trim();
			// 空、休み、仮押さえ、ふだんの営業、貸切は会ではない
			if (
				!summary ||
				/^(休み|休業|定休日|仮予約|通常営業|貸切営業)$/.test(summary)
			)
				continue;
			const ranges = slot.times
				.flatMap((t) => t.split("／"))
				.map((t) => TIME.exec(t.trim()) as RegExpExecArray);
			const at = (h: string, mi: string | undefined) =>
				new Date(dayStart + (+h * 60 + +(mi ?? 0)) * 60_000);
			let start = new Date(dayStart);
			let end: Date | null = new Date(dayStart + DAY_MS);
			const first = ranges[0];
			const last = ranges.at(-1);
			if (first && last) {
				start = at(first[1], first[2]);
				end = last[3] ? at(last[3], last[4]) : null;
				if (end && end <= start) end = new Date(end.getTime() + DAY_MS);
			}
			// 1日店長の X などへのリンクは、会の告知先として説明に残す（run.ts の unwrapUrl が読む）
			const href = /<a href="([^"]+)"/.exec(html)?.[1];
			events.push({
				uid: i ? `${uid}-${i + 1}` : uid,
				summary,
				description: href ? `<a href="${href}">` : null,
				location: null,
				start,
				end,
				allDay: !first,
				rrule: null,
				exdates: [],
				recurrenceId: null,
				cancelled: false,
			});
		}
	}
	return { name: null, events };
}

export async function fetchFreecalend(
	url: string,
	from: Date,
	to: Date,
	shop?: string,
): Promise<IcsCalendar> {
	const memNo = freecalendMemNo(url);
	if (!memNo) throw new Error(`freecalend の URL ではありません: ${url}`);
	const res = await fetch("https://freecalend.com/open/data", {
		method: "POST",
		headers: {
			"content-type": "application/x-www-form-urlencoded;charset=UTF-8",
			"user-agent": IMPORTER_UA,
		},
		body: buildFreecalendBody(memNo, monthsBetween(from, to)),
	});
	if (!res.ok) throw new Error(`HTTP ${res.status}`);
	return parseFreecalendResponse(await res.text(), memNo, shop);
}
