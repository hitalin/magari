<script lang="ts">
import { onMount, type Snippet } from "svelte";
import { SIZES, type Stroke } from "#lib/graffiti.ts";
import { drawStroke, WIDTH } from "#lib/graffiti-draw.ts";
import { hand } from "#lib/graffiti-hand.svelte.ts";

// フライヤーのおえかき。中に今のフライヤーを入れて使う。
// 右下のチョークを持っている間（地面の落書きと同じ暗がり、同じ道具箱）、フライヤーのあった所が紙になり、そこに引いた線は紙に描かれる（紙の外は地面の落書き）。
// 描いた絵は PNG にして ondone へ渡す（受け取った側が、フライヤーの画像としてそのまま上げる）。線は残さず、絵だけが残る。
let { ondone, children }: { ondone: (file: File) => void; children: Snippet } =
	$props();
const open = $derived(hand.holding);
onMount(() => {
	hand.papers++;
	return () => {
		hand.papers--;
	};
});

// 紙は A 判の縦（1 : √2）。線の座標は紙の上の px、画像はその SCALE 倍で作る
const W = 600;
const H = 849;
const SCALE = 2;
// 紙の色。地面と同じ黒（持ったばかりの白いチョークがそのまま映る）と、白い紙
const PAPERS: [string, string][] = [
	["黒い紙", "#161514"],
	["白い紙", "#f1efe9"],
];
// スプレーを止めたままにすると、この間隔で垂れが伸びる（地面の落書きと同じ）
const DWELL_MS = 280;
const MAX_DWELL = 6;

let canvas = $state<HTMLCanvasElement>();
let paper = $state(0);
let strokes = $state.raw<Stroke[]>([]);
let current: Stroke | null = null;
let frame = 0;
let dwellTimer: ReturnType<typeof setTimeout> | undefined;
let tip = $state<[number, number] | null>(null);
// 筆先の輪は画面の px。紙は画面に合わせて縮むので、その分だけ小さくする
let shrink = $state(1);
const tipSize = $derived(
	Math.max(WIDTH[hand.tool] * SIZES[hand.size] * shrink, 6),
);

function paint() {
	frame = 0;
	const c = canvas?.getContext("2d");
	if (!c) return;
	c.setTransform(1, 0, 0, 1, 0, 0);
	c.clearRect(0, 0, W * SCALE, H * SCALE);
	c.setTransform(SCALE, 0, 0, SCALE, 0, 0);
	c.lineCap = "round";
	c.lineJoin = "round";
	for (const stroke of strokes) drawStroke(c, stroke);
	if (current) drawStroke(c, current, 1, true);
}
function schedule() {
	if (!frame) frame = requestAnimationFrame(paint);
}

// 紙は貼った傾きのまま描くので、場所は紙の上の座標（offsetX / offsetY）で受ける
function at(e: PointerEvent): [number, number] {
	return [Math.round(e.offsetX / shrink), Math.round(e.offsetY / shrink)];
}

function dwell() {
	clearTimeout(dwellTimer);
	if (current?.tool !== "spray") return;
	dwellTimer = setTimeout(() => {
		if (!current) return;
		const pts = current.points;
		const last = pts[pts.length - 1];
		const held = pts.findLastIndex((p) => p[0] !== last[0] || p[1] !== last[1]);
		if (pts.length - 1 - held > MAX_DWELL) return;
		pts.push([last[0], last[1]]);
		schedule();
		dwell();
	}, DWELL_MS);
}

function down(e: PointerEvent) {
	(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
	shrink = (e.currentTarget as HTMLElement).clientWidth / W;
	current = {
		tool: hand.tool,
		color: hand.color,
		size: hand.size,
		points: [at(e)],
	};
	dwell();
	schedule();
}
function move(e: PointerEvent) {
	tip = e.pointerType === "mouse" ? [e.offsetX, e.offsetY] : null;
	if (!current) return;
	const p = at(e);
	const last = current.points[current.points.length - 1];
	if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 2) return;
	current.points.push(p);
	dwell();
	schedule();
}
function up() {
	clearTimeout(dwellTimer);
	if (!current) return;
	strokes = [...strokes, current];
	current = null;
}

// 開くたびに、描きかけの線を紙に戻す
$effect(() => {
	if (!open || !canvas) return;
	shrink = canvas.clientWidth / W;
	schedule();
});
function undo() {
	strokes = strokes.slice(0, -1);
	schedule();
}
function clear() {
	if (!confirm("描いた絵をすべて消します。よろしいですか？")) return;
	strokes = [];
	schedule();
}
// 紙の色を敷いた上に絵を重ねて、1 枚の PNG にする（消しゴムで抜いた所は紙の色になる）
function done() {
	if (!canvas) return;
	const out = document.createElement("canvas");
	out.width = canvas.width;
	out.height = canvas.height;
	const c = out.getContext("2d");
	if (!c) return;
	c.fillStyle = PAPERS[paper][1];
	c.fillRect(0, 0, out.width, out.height);
	c.drawImage(canvas, 0, 0);
	out.toBlob((blob) => {
		if (!blob) return;
		hand.holding = false;
		ondone(new File([blob], "oekaki.png", { type: "image/png" }));
	}, "image/png");
}
</script>

{#if open}
	<div class="flyer-drawing">
		<canvas
			bind:this={canvas}
			width={W * SCALE}
			height={H * SCALE}
			style="background: {PAPERS[paper][1]}"
			onpointerdown={down}
			onpointermove={move}
			onpointerleave={() => (tip = null)}
			onpointerup={up}
			onpointercancel={up}
		></canvas>
		{#if tip}
			<span class="tip" style="left: {tip[0]}px; top: {tip[1]}px; width: {tipSize}px; height: {tipSize}px; border-color: {paper === 0 ? '#f1efe9' : '#161514'}"></span>
		{/if}
		<!-- 紙のすぐ下に、紙だけの操作（道具・色・太さは右下の道具箱） -->
		<div class="acts">
			{#each PAPERS as [label, c], i (label)}
				<button type="button" class:on={paper === i} aria-pressed={paper === i} onclick={() => (paper = i)}>
					<span style="background: {c}" aria-hidden="true"></span>{label}
				</button>
			{/each}
			<button type="button" disabled={!strokes.length} onclick={undo}>1 つ戻す</button>
			<button type="button" disabled={!strokes.length} onclick={clear}>全部消す</button>
			<button type="button" class="done" disabled={!strokes.length} onclick={done}>このフライヤーにする</button>
		</div>
	</div>
{:else}
	{@render children()}
{/if}

<style>
	/* フライヤーのあった所に、同じ幅で置く紙 */
	.flyer-drawing {
		position: relative;
	}
	canvas {
		display: block;
		width: 100%;
		aspect-ratio: 600 / 849;
		cursor: crosshair;
		touch-action: none;
	}
	/* 落書きの暗がりと、指を受ける面（Graffiti の .catch、45）より前に出すため、紙を貼っている枠ごと持ち上げる */
	:global(.flyer-pin:has(> .flyer-drawing)) {
		z-index: 46;
	}
	/* 広い画面ではフライヤーの列が追従（sticky）で重なりの単位になるので、列ごと前に出す。
	   紙のほかは暗がりと同じ濃さに沈め、指は地面へ通す（その上にも落書きできる） */
	@media (min-width: 48rem) {
		:global(.detail-flyer:has(.flyer-drawing)) {
			z-index: 46;
			pointer-events: none;
		}
		:global(.detail-flyer:has(.flyer-drawing) > :not(:has(> .flyer-drawing))) {
			opacity: 0.45;
		}
		.flyer-drawing {
			pointer-events: auto;
		}
	}
	.acts {
		position: absolute;
		top: calc(100% + 0.6rem);
		left: 0;
		right: 0;
		/* 紙は傾けて貼ってあるが、操作の札はまっすぐ置く */
		transform: rotate(calc(-1 * var(--tilt, 0deg)));
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem;
		padding: 0.4rem;
		border: 1px solid var(--color-line);
		border-radius: var(--radius-md);
		background: var(--color-surface);
	}
	.acts button {
		display: flex;
		flex: 1 1 auto;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		height: 1.9rem;
		padding-inline: 0.5rem;
		border-radius: 4px;
		font-size: var(--text-2xs);
		white-space: nowrap;
		color: var(--color-muted);
	}
	.acts button:hover:not(:disabled) {
		background: var(--color-surface-2);
		color: var(--color-text);
	}
	.acts button.on {
		background: var(--color-surface-2);
		outline: 1px solid var(--color-text);
		color: var(--color-text);
	}
	.acts button:disabled {
		opacity: 0.35;
	}
	.acts button.done {
		flex-basis: 100%;
		background: var(--color-accent);
		color: var(--color-ink);
		font-weight: 700;
	}
	.acts span {
		width: 0.8rem;
		height: 1.1rem;
		box-shadow: inset 0 0 0 1px var(--color-line);
	}
	/* 筆先の輪。いまの太さ */
	.tip {
		position: absolute;
		border: 1.5px solid;
		border-radius: 9999px;
		transform: translate(-50%, -50%);
		pointer-events: none;
	}
</style>
