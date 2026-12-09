import {
	COLORS,
	markerHalf,
	outline,
	SIZES,
	type Stroke,
	sprayDrips,
	sprayHalf,
	type Tool,
} from "#lib/graffiti.ts";

// 落書きの線を canvas に描く（地面の Graffiti と、フライヤーのおえかき FlyerDraw が使う）

// 道具ごとの太さ（px。太さ「中」のとき）
export const WIDTH: Record<Tool, number> = {
	chalk: 3,
	crayon: 8,
	marker: 10,
	paint: 18,
	spray: 15,
	eraser: 28,
};

// 道具箱に並べる順。3 つ目は絵（24px の線画）
export const TOOLS: [Tool, string, string][] = [
	["chalk", "チョーク", "M5 19h3L19 8l-3-3L5 16z"],
	[
		"crayon",
		"クレヨン",
		"M4 20l1-4.6L16.4 4.1l3.5 3.6L8.6 19zM8.6 11.8l3.5 3.6M12.8 7.6l3.6 3.6",
	],
	["marker", "マーカー", "M4 20h5l2-2-5-5-2 2zM8 11l7-7 5 5-7 7"],
	["paint", "ペンキ", "M4 4h13v5H4zM17 6.5h3V12h-8v3M10.5 15h3v6h-3z"],
	["spray", "スプレー", "M9 10h7v11H9zM11 10V7h3v3M5 4h.01M5 8h.01M7.5 6h.01"],
	["eraser", "消しゴム", "M8 19l-4-4L14 5l6 6-8 8zM9 10l6 6M8 19h12"],
];

type Point = [number, number];
// 1 本の線を、塗る形の重なりにしたもの。width があれば線として引き、無ければ中を塗る
type Shape = { path: Path2D; alpha: number; width?: number };
// 残した線は変わらないので、形は 1 度だけ作る（スクロールのたびに全部描き直すため）
export const shapes = new WeakMap<Stroke, Shape[]>();

// 点と点の中間を通る曲線でつなぎ、角を丸める
function curve(path: Path2D, points: Point[], closed: boolean) {
	const n = points.length;
	const mid = (a: Point, b: Point): Point => [
		(a[0] + b[0]) / 2,
		(a[1] + b[1]) / 2,
	];
	if (closed) {
		path.moveTo(...mid(points[n - 1], points[0]));
		for (let i = 0; i < n; i++)
			path.quadraticCurveTo(
				...points[i],
				...mid(points[i], points[(i + 1) % n]),
			);
		path.closePath();
		return;
	}
	path.moveTo(...points[0]);
	for (let i = 1; i < n - 1; i++)
		path.quadraticCurveTo(...points[i], ...mid(points[i], points[i + 1]));
	path.lineTo(...points[n - 1]);
}

function shape({ tool, size, points }: Stroke): Shape[] {
	const w = WIDTH[tool] * SIZES[size];
	const path = new Path2D();
	if (tool === "marker") {
		curve(path, outline(points, markerHalf(points, w)), true);
		return [{ path, alpha: 1 }];
	}
	if (tool !== "spray") {
		curve(path, points, false);
		return [{ path, alpha: tool === "chalk" ? 0.9 : 1, width: w }];
	}
	// スプレー: 芯の外に薄い霧を重ね、まわりに飛沫を散らし、止めていた所から垂らす
	const pts = points.filter(
		(p, i) => i === 0 || p[0] !== points[i - 1][0] || p[1] !== points[i - 1][1],
	);
	const half = sprayHalf(pts, w);
	const widened = (by: number) => {
		const mist = new Path2D();
		curve(
			mist,
			outline(
				pts,
				half.map((h) => h + w * by),
			),
			true,
		);
		return mist;
	};
	curve(path, outline(pts, half), true);
	for (const { x, y, length } of sprayDrips(points, w)) {
		const r = Math.max(1.2, w * 0.1);
		curve(
			path,
			outline(
				[
					[x, y],
					[x, y + length / 2],
					[x, y + length],
				],
				[r, r * 0.7, r * 1.15],
			),
			true,
		);
	}
	const specks = new Path2D();
	for (const [i, [x, y]] of pts.entries()) {
		// 同じ絵はいつも同じ所に飛沫が出る
		const rnd = (k: number) =>
			Math.abs(Math.sin(x * 12.9898 + y * 78.233 + k * 37.719) * 43758.5453) %
			1;
		const a = rnd(1) * Math.PI * 2;
		const d = half[i] + w * (0.2 + rnd(2) * 0.9);
		const sx = x + Math.cos(a) * d;
		const sy = y + Math.sin(a) * d;
		specks.moveTo(sx, sy);
		specks.arc(sx, sy, 0.5 + rnd(3) * 0.9, 0, Math.PI * 2);
	}
	return [
		{ path: widened(0.62), alpha: 0.05 },
		{ path: widened(0.42), alpha: 0.09 },
		{ path: widened(0.26), alpha: 0.14 },
		{ path: widened(0.12), alpha: 0.22 },
		{ path: specks, alpha: 0.6 },
		{ path, alpha: 0.95 },
	];
}

// チョークは粉なので、色を粒の模様にして引く（マーカーやペンキは地面の目を埋めるので、べた塗り）。
// クレヨンは蝋なので、粒が大きく、乗った所は濃い（地面の目の低い所には乗らず、そこだけ抜ける）
const grains = new Map<string, CanvasPattern | null>();
function grain(c: CanvasRenderingContext2D, color: number, crayon: boolean) {
	const key = `${crayon ? "k" : "c"}${color}`;
	let pattern = grains.get(key);
	if (pattern === undefined) {
		const tile = document.createElement("canvas");
		tile.width = tile.height = 96;
		const t = tile.getContext("2d");
		if (t) {
			t.fillStyle = COLORS[color];
			const cell = crayon ? 2 : 1;
			for (let y = 0; y < 96; y += cell)
				for (let x = 0; x < 96; x += cell) {
					const r = Math.random();
					if (r < (crayon ? 0.3 : 0.45)) continue;
					t.globalAlpha = crayon ? 0.8 + r * 0.2 : r;
					t.fillRect(x, y, cell, cell);
				}
		}
		pattern = c.createPattern(tile, "repeat");
		grains.set(key, pattern);
	}
	return pattern ?? COLORS[color];
}

// fade: 古さによる薄さ（1 がそのまま）。live: いま引いている線（点が増えるので、形を毎回作る）
export function drawStroke(
	c: CanvasRenderingContext2D,
	stroke: Stroke,
	fade = 1,
	live = false,
) {
	let parts = live ? undefined : shapes.get(stroke);
	if (!parts) {
		parts = shape(stroke);
		if (!live) shapes.set(stroke, parts);
	}
	// 消しゴムは色を塗らず、それまでに描いた線を抜く（古さで薄くはしない）
	const erasing = stroke.tool === "eraser";
	c.globalCompositeOperation = erasing ? "destination-out" : "source-over";
	const style =
		stroke.tool === "chalk" || stroke.tool === "crayon"
			? grain(c, stroke.color, stroke.tool === "crayon")
			: COLORS[stroke.color];
	c.strokeStyle = style;
	c.fillStyle = style;
	for (const { path, alpha, width } of parts) {
		c.globalAlpha = erasing ? 1 : alpha * fade;
		if (width) {
			c.lineWidth = width;
			c.stroke(path);
		} else c.fill(path);
	}
}
