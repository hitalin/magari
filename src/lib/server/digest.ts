// 運営のアカウント（X、のちに Misskey）が毎日知らせる「きょうの会」の中身。どの会を、どんな行で出すかを決める。
// 送り先ごとの書き方（字数、分け方、無害化）は digest-x.ts などに置く
import { dayKey, formatRowTime } from "../date.ts";
import { optedOut } from "./announce.ts";
import { HANDLE, titleBlocked, titleClosed } from "./import/normalize.ts";

export type DigestEvent = {
	id: string;
	title: string;
	description: string | null;
	// 告知の URL（差し替えがあればそちら）
	url: string | null;
	startsAt: Date;
	endsAt: Date | null;
	allDay: boolean;
	area: string | null;
	spaceName: string | null;
	locationName: string | null;
	source: string | null;
	coverKey: string | null;
	urlUnverified: boolean;
};

export type DigestRow = {
	eventId: string;
	area: string | null;
	venue: string | null;
	time: string;
	title: string;
	coverKey: string | null;
};

export type Dropped = { eventId: string; title: string; reason: string };

export type DigestContext = {
	// JST の日付（YYYY-MM-DD）
	day: string;
	now: Date;
	// 運営が sources.ts に書いた取り込み元の id。ログインした人がつないだ予定表（actor-…）と人が載せた会は出さない
	// （題を自由に書けるので、運営のアカウントの文面を誰でも決められてしまう）
	sourceIds: ReadonlySet<string>;
	// 予定表を読めていない取り込み元の id（古いままの会を「きょう」と言わない）
	failing: ReadonlySet<string>;
	optOuts: ReadonlySet<string>;
	blockedTitles: string[];
};

// 予定表の題に書いて知らせる中止・延期（「キャンセル→…」「…（中止）」）。会の題にたまたま入るものも落とす（落とす側が安全）
const CALLED_OFF = /キャンセル|中止|延期/;
// これより早く終わる会は、知らせても間に合わない
const LEAD_MS = 3_600_000;

// 題に書かれた主催の X の ID を、ID ごと落とす（運営のアカウントからメンションしない。X の規則が頼まれていないメンションを禁じている）
export function stripHandles(title: string): string {
	const first = HANDLE.exec(title)?.[1];
	const stripped = title
		.replace(
			new RegExp(`\\s*(?:(?<![A-Za-z0-9])by\\s*)?${HANDLE.source}`, "gi"),
			"",
		)
		.replace(/\s+(?=[)）\]】])/g, "")
		.replace(/[(（[【]\s*[)）\]】]/g, "")
		.trim();
	return stripped || (first ?? "");
}

export function digestRows(
	events: DigestEvent[],
	ctx: DigestContext,
): { rows: DigestRow[]; dropped: Dropped[] } {
	const dropped: Dropped[] = [];
	const kept = events.filter((e) => {
		const reason = dropReason(e, ctx);
		if (reason) dropped.push({ eventId: e.id, title: e.title, reason });
		return !reason;
	});
	kept.sort(
		(a, b) =>
			a.startsAt.getTime() - b.startsAt.getTime() ||
			(a.spaceName ?? "").localeCompare(b.spaceName ?? "", "ja") ||
			a.id.localeCompare(b.id),
	);
	const rows = kept.map((e) => ({
		eventId: e.id,
		area: e.area,
		venue: e.spaceName ?? e.locationName,
		time: formatRowTime(
			{
				startsAt: e.startsAt.toISOString(),
				endsAt: e.endsAt?.toISOString() ?? null,
				allDay: e.allDay,
			},
			ctx.day,
		)[0],
		title: stripHandles(e.title),
		// 告知は誰でも知らせられ、確かめられなかったポストの画像もフライヤーに入る。運営のアカウントからは流さない
		coverKey: e.urlUnverified ? null : e.coverKey,
	}));
	return { rows, dropped };
}

function dropReason(e: DigestEvent, ctx: DigestContext): string | null {
	const slash = e.source?.lastIndexOf("/") ?? -1;
	const sourceId = e.source?.slice(0, slash) ?? "";
	if (!ctx.sourceIds.has(sourceId)) return "取り込み元";
	// 運営が店に頼まれて手で書いた会（/manual）は、予定表と関わりが無い
	if (ctx.failing.has(sourceId) && !e.source?.endsWith("/manual"))
		return "予定表が読めていない";
	if (dayKey(e.startsAt) !== ctx.day) return "別の日";
	if (
		e.endsAt &&
		e.endsAt > e.startsAt &&
		e.endsAt.getTime() < ctx.now.getTime() + LEAD_MS
	)
		return "もうすぐ終わる";
	if (CALLED_OFF.test(e.title)) return "中止・延期";
	if (titleClosed(e.title)) return "休み";
	if (titleBlocked(e.title, ctx.blockedTitles)) return "止めた題";
	if (optedOut(e, ctx.optOuts)) return "掲載拒否";
	return null;
}
