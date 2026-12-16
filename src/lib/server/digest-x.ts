// 「きょうの会」の X での書き方。地域のかたまりごとに投稿し、分かれた続きは自分の前の本への返信でつなぐ。
// リンクとメンションは使わず（リンクの付いた投稿は料金が 13 倍になる）、ハッシュタグは運営が決めたものだけを付ける
import { compareArea } from "../area.ts";
import { formatDay } from "../date.ts";
import type { DigestRow, Dropped } from "./digest.ts";

export type XDraft = {
	text: string;
	eventIds: string[];
	coverKeys: string[];
	// 同じ地域の続き（2/3 など）。前の本への返信にして、ひと続きで読めるようにする
	continues: boolean;
};

const LIMIT = 280;
// 1 本の行数。フライヤーを行の順に添えるので、読める数に抑える
const ROWS = 4;
// 1 つのかたまりの本数。同じ地域の投稿でタイムラインを埋めない
const POSTS = 3;
const TITLE = 60;
const VENUE = 40;
// タグは 1 本に 3 つまで（多く並べると、スパムと見なされやすい）。
// 1 つ目は、ミュートするためのタグ。イベントカレンダー◱しか使わない語にして、X の「ミュートするキーワード」に入れても、ほかの人の投稿を巻き込まないようにする
// 2 つ目は、その地域で催しを探す人に向けたタグ（いくつもの県が混ざる「各地」には付けない）
const AREA_TAGS: Record<string, string> = {
	東京: "#まがり東京 #東京イベント",
	関西: "#まがり関西 #関西イベント",
	"": "#まがり各地",
};
// 3 つ目は、イベントバーを探す人に向けたタグ
const TAG = "#イベントバー";
export const KANSAI = ["京都", "大阪", "兵庫", "滋賀", "奈良", "和歌山"];

// X は半角英数などを 1、かなや漢字や絵文字を 2 と数える。ASCII だけを 1 にして、多めに数える（少なく数えると投稿が弾かれる）
export const weight = (text: string): number =>
	[...text].reduce((n, ch) => n + ((ch.codePointAt(0) ?? 0) < 0x80 ? 1 : 2), 0);

// X がリンク・メンション・ハッシュタグ・キャッシュタグにする文字を無くす。
// リンクは「英数字 + 半角の . + TLD」で決まり、TLD には「みんな」「健康」など日本語もあるので、. はすべて全角にする
export const xSafe = (text: string): string =>
	text
		.replace(/https?:\/\/\S+/g, "")
		.replace(/[@＠]/g, " ")
		.replace(/[#＃$＄]/g, "")
		.replaceAll(".", "．")
		.replace(/[(（[【]\s*[)）\]】]/g, "")
		.replace(/\s+/g, " ")
		.trim();

const segmenter = new Intl.Segmenter("ja", { granularity: "grapheme" });

// 重みが max を超える文を、字の境で切って「…」を付ける
function cut(text: string, max: number): string {
	if (weight(text) <= max) return text;
	let out = "";
	for (const { segment } of segmenter.segment(text)) {
		if (weight(out + segment) > max - 2) break;
		out += segment;
	}
	return `${out.trimEnd()}…`;
}

function line(row: DigestRow): string | null {
	const title = cut(xSafe(row.title), TITLE);
	if (!title) return null;
	const venue = cut(
		xSafe((row.venue ?? "").replace(/^イベントバー/, "").split(/[,、]/)[0]),
		VENUE,
	);
	// 1 行目に時刻とハコ、2 行目に題。長い題が折り返しても、どこからが次の会かが分かる
	return `${row.time}${venue ? ` ${venue}` : ""}\n${title}`;
}

const groupOf = (area: string | null): string =>
	area === "東京" ? "東京" : area && KANSAI.includes(area) ? "関西" : "";

type Line = { row: DigestRow; text: string };

// 1 つのかたまりを、行数をならして分ける。280 に収まらなければ本数を増やし、POSTS 本を超えるなら前から詰めて残りを「ほか N 件」にする
function split(
	head: string,
	tag: string,
	lines: Line[],
): { text: string; rows: Line[] }[] {
	const build = (rows: Line[], i: number, n: number, more = 0) => ({
		// 見出し、会、タグを、空の行で分ける
		text: [
			`${head}${n > 1 ? ` (${i + 1}/${n})` : ""}`,
			...rows.map((l) => l.text),
			...(more ? [`ほか ${more} 件`] : []),
			`${tag} ${TAG}`,
		].join("\n\n"),
		rows,
	});
	for (let n = Math.ceil(lines.length / ROWS); n <= POSTS; n++) {
		const posts = Array.from({ length: n }, (_, i) => {
			const from = Math.ceil((i * lines.length) / n);
			const to = Math.ceil(((i + 1) * lines.length) / n);
			return build(lines.slice(from, to), i, n);
		});
		if (posts.every((p) => weight(p.text) <= LIMIT)) return posts;
	}
	const posts: { text: string; rows: Line[] }[] = [];
	let rest = lines;
	for (let i = 0; i < POSTS && rest.length; i++) {
		let take = Math.min(ROWS, rest.length);
		// 最後の 1 本は、入らなかった分を「ほか N 件」と書くぶんを空ける
		const fits = (k: number) =>
			weight(
				build(rest.slice(0, k), i, POSTS, i === POSTS - 1 ? rest.length - k : 0)
					.text,
			) <= LIMIT;
		while (take > 1 && !fits(take)) take--;
		posts.push(
			build(
				rest.slice(0, take),
				i,
				POSTS,
				i === POSTS - 1 ? rest.length - take : 0,
			),
		);
		rest = rest.slice(take);
	}
	return posts;
}

export function xDrafts(
	day: string,
	rows: DigestRow[],
): { drafts: XDraft[]; dropped: Dropped[] } {
	const dropped: Dropped[] = [];
	const groups = new Map<string, Line[]>();
	for (const row of rows) {
		const text = line(row);
		if (!text) {
			dropped.push({
				eventId: row.eventId,
				title: row.title,
				reason: "題が空",
			});
			continue;
		}
		const key = groupOf(row.area);
		groups.set(key, [...(groups.get(key) ?? []), { row, text }]);
	}
	// 「12月17日(木)」を「12/17(木)」に
	const date = formatDay(`${day}T00:00:00+09:00`)
		.replace("月", "/")
		.replace("日(", "(");
	const drafts: XDraft[] = [];
	for (const key of ["東京", "関西", ""]) {
		const lines = groups.get(key);
		if (!lines) continue;
		let name = key;
		if (!key) {
			// 残りの地域は、見出しに地域の名前を並べ、行も地域ごとにまとめる
			lines.sort((a, b) => compareArea(a.row.area, b.row.area));
			name = [...new Set(lines.map((l) => l.row.area ?? "そのほか"))].join(
				"・",
			);
		}
		for (const [i, post] of split(
			`${date} ${name}`,
			AREA_TAGS[key],
			lines,
		).entries())
			drafts.push({
				text: post.text,
				eventIds: post.rows.map((l) => l.row.eventId),
				coverKeys: post.rows.flatMap((l) => l.row.coverKey ?? []),
				continues: i > 0,
			});
	}
	return { drafts, dropped };
}
