// 「まとめて告知する」の画像を canvas に描く（ブラウザの中だけで作る。サーバーの撮影の枠を使わない）。
// 見た目はサイトと同じ: 黒いアスファルトにガムテープの札、名前と題は明朝
import { flyerQr } from "./flyer";
import { type ScheduleDay, VACANT_NOTE, VACANT_WORD } from "./schedule";

export type ScheduleImage = {
	name: string;
	label: string;
	days: ScheduleDay[];
	// QR にするページの URL と、その下に書く短い形（magari.cc/@handle）
	url: string;
	shortUrl: string;
};

const W = 1200;
const PAD = 72;
// 日付の列と時刻の列の幅
const DAY_W = 190;
const TIME_W = 130;
// これより多い会は「ほか n 件」にまとめる（縦に長すぎる画像は、貼った先で読めない）
const MAX_ITEMS = 40;
const DARK = {
	bg: "#151617",
	text: "#f1efe9",
	muted: "#a9a49c",
	line: "rgb(241 239 233 / 0.14)",
	tape: "#c4874a",
	tapeInk: "#1c1206",
	accent: "#d9a263",
	qrBg: "#f1efe9",
	qrInk: "#0a0b0c",
};
// 紙に刷るとき。地を塗らず、インクを使わない
const PAPER: typeof DARK = {
	bg: "#fff",
	text: "#111",
	muted: "#555",
	line: "rgb(0 0 0 / 0.25)",
	tape: "#111",
	tapeInk: "#fff",
	accent: "#7a3c0e",
	qrBg: "#fff",
	qrInk: "#000",
};

function fonts() {
	const css = getComputedStyle(document.documentElement);
	return {
		serif: css.getPropertyValue("--font-serif") || "serif",
		sans: css.getPropertyValue("--font-sans") || "sans-serif",
		mono: css.getPropertyValue("--font-mono") || "monospace",
	};
}

function drawQr(
	c: CanvasRenderingContext2D,
	url: string,
	x: number,
	y: number,
	size: number,
	color: typeof DARK,
) {
	const qr = flyerQr(url);
	c.fillStyle = color.qrBg;
	c.fillRect(x, y, size, size);
	c.save();
	c.translate(x, y);
	c.scale(size / qr.size, size / qr.size);
	c.fillStyle = color.qrInk;
	c.fill(new Path2D(qr.d));
	c.restore();
}

// 幅に収まるように字の単位で折る（日本語は語で切れない）。lines 行を越える分は「…」にする
function wrap(
	ctx: CanvasRenderingContext2D,
	text: string,
	width: number,
	lines: number,
): string[] {
	const out: string[] = [];
	let cur = "";
	for (const ch of text) {
		if (ctx.measureText(cur + ch).width <= width) {
			cur += ch;
			continue;
		}
		if (out.length === lines - 1) {
			while (cur && ctx.measureText(`${cur}…`).width > width)
				cur = [...cur].slice(0, -1).join("");
			out.push(`${cur}…`);
			return out;
		}
		out.push(cur);
		cur = ch;
	}
	out.push(cur);
	return out;
}

export function drawSchedule(
	canvas: HTMLCanvasElement,
	m: ScheduleImage,
	// 紙に刷る用（白地に黒）
	paper = false,
) {
	const ctx = canvas.getContext("2d");
	if (!ctx) return;
	const COLOR = paper ? PAPER : DARK;
	const { serif, sans, mono } = fonts();
	const FONT = {
		tape: `700 30px ${sans}`,
		name: `700 68px ${serif}`,
		date: `700 44px ${serif}`,
		weekday: `26px ${sans}`,
		time: `600 32px ${sans}`,
		title: `700 36px ${serif}`,
		with: `24px ${sans}`,
		note: `26px ${sans}`,
		url: `34px ${mono}`,
	};

	// 描くものを上から順に並べ、高さが決まってから canvas の大きさを決める（大きさを変えると、描いたものと設定が消える）
	const ops: ((c: CanvasRenderingContext2D) => void)[] = [];
	const text =
		(s: string, x: number, y: number, font: string, color: string) =>
		(c: CanvasRenderingContext2D) => {
			c.font = font;
			c.fillStyle = color;
			c.fillText(s, x, y);
		};
	const rule = (y: number) => (c: CanvasRenderingContext2D) => {
		c.fillStyle = COLOR.line;
		c.fillRect(PAD, y, W - PAD * 2, 2);
	};
	let y = PAD;

	// 期間を書いたガムテープの札
	const tape = `${m.label} の予定`;
	ctx.font = FONT.tape;
	const tapeW = ctx.measureText(tape).width + 56;
	const tapeY = y;
	ops.push((c) => {
		c.save();
		c.translate(PAD - 12, tapeY + 30);
		c.rotate(-0.02);
		c.fillStyle = COLOR.tape;
		c.fillRect(0, -30, tapeW, 60);
		c.font = FONT.tape;
		c.fillStyle = COLOR.tapeInk;
		c.fillText(tape, 28, 2);
		c.restore();
	});
	y += 60 + 44;

	ctx.font = FONT.name;
	for (const line of wrap(ctx, m.name, W - PAD * 2, 2)) {
		ops.push(text(line, PAD, y + 40, FONT.name, COLOR.text));
		y += 88;
	}
	y += 20;
	ops.push(rule(y));
	y += 2;

	const titleX = PAD + DAY_W + TIME_W;
	let left = MAX_ITEMS;
	let dropped = 0;
	for (const day of m.days) {
		if (left === 0) {
			dropped += day.items.length;
			continue;
		}
		y += 34;
		ops.push(text(day.date, PAD, y + 22, FONT.date, COLOR.text));
		ctx.font = FONT.date;
		const dateW = ctx.measureText(day.date).width;
		ops.push(
			text(
				day.weekday,
				PAD + dateW + 12,
				y + 24,
				FONT.weekday,
				day.weekday === "土" || day.weekday === "日"
					? COLOR.accent
					: COLOR.muted,
			),
		);
		if (day.vacant) {
			// 空いている日は 1 行。開ける人への呼びかけにする
			left--;
			ops.push(
				text(VACANT_WORD, PAD + DAY_W, y + 22, FONT.time, COLOR.accent),
				text(VACANT_NOTE, titleX, y + 22, FONT.with, COLOR.muted),
			);
			y += 50 + 14;
		}
		for (const item of day.items) {
			if (left === 0) {
				dropped++;
				continue;
			}
			left--;
			ops.push(text(item.time, PAD + DAY_W, y + 22, FONT.time, COLOR.accent));
			ctx.font = FONT.title;
			for (const line of wrap(ctx, item.title, W - PAD - titleX, 2)) {
				ops.push(text(line, titleX, y + 22, FONT.title, COLOR.text));
				y += 50;
			}
			if (item.with) {
				ctx.font = FONT.with;
				const [line] = wrap(ctx, item.with, W - PAD - titleX, 1);
				ops.push(text(line, titleX, y + 14, FONT.with, COLOR.muted));
				y += 36;
			}
			y += 14;
		}
		y += 20;
		ops.push(rule(y));
		y += 2;
	}
	if (m.days.length === 0 || dropped) {
		y += 56;
		ops.push(
			text(
				dropped ? `ほか ${dropped} 件` : "いま決まっている予定はありません。",
				PAD,
				y,
				FONT.note,
				COLOR.muted,
			),
		);
		y += 30;
	}

	// 足元に、ページへ飛ぶ QR と URL
	y += 48;
	const QR = 150;
	const qrY = y;
	ops.push((c) => drawQr(c, m.url, PAD, qrY, QR, COLOR));
	ops.push(
		text("くわしくは", PAD + QR + 32, qrY + 54, FONT.with, COLOR.muted),
		text(m.shortUrl, PAD + QR + 32, qrY + 104, FONT.url, COLOR.text),
	);
	y += QR + PAD;

	canvas.width = W;
	canvas.height = y;
	ctx.fillStyle = COLOR.bg;
	ctx.fillRect(0, 0, W, y);
	ctx.textBaseline = "middle";
	for (const op of ops) op(ctx);
}

// 店に置く札。読むとページが開く QR を大きく刷る（A5 の縦横比、白地に黒）
export function drawCard(
	canvas: HTMLCanvasElement,
	m: Pick<ScheduleImage, "name" | "url" | "shortUrl">,
) {
	const ctx = canvas.getContext("2d");
	if (!ctx) return;
	const { serif, sans, mono } = fonts();
	const H = 1697;
	const QR = 640;
	canvas.width = W;
	canvas.height = H;
	ctx.fillStyle = PAPER.bg;
	ctx.fillRect(0, 0, W, H);
	ctx.textBaseline = "middle";
	ctx.textAlign = "center";
	ctx.fillStyle = PAPER.text;
	ctx.font = `700 84px ${serif}`;
	let y = 250;
	for (const line of wrap(ctx, m.name, W - PAD * 2, 2)) {
		ctx.fillText(line, W / 2, y);
		y += 108;
	}
	ctx.font = `44px ${sans}`;
	ctx.fillStyle = PAPER.muted;
	ctx.fillText("これからの予定は、こちらから", W / 2, y + 30);
	drawQr(ctx, m.url, (W - QR) / 2, y + 130, QR, PAPER);
	ctx.font = `48px ${mono}`;
	ctx.fillStyle = PAPER.text;
	ctx.fillText(m.shortUrl, W / 2, y + 130 + QR + 90);
	ctx.textAlign = "start";
}
