<script lang="ts">
import { tick } from "svelte";
import Field from "#lib/components/Field.svelte";
import { PRINT_ICON, printSheet } from "#lib/print-flyer.ts";
import {
	type ScheduleSpan,
	scheduleDays,
	scheduleRange,
	scheduleText,
} from "#lib/schedule.ts";
import { drawCard, drawSchedule } from "#lib/schedule-image.ts";
import { misskeyShareUrl, xShareUrl } from "#lib/share.ts";
import { MISSKEY_ICON, SNS_ICON } from "#lib/sns.ts";
import { vacantDays } from "#lib/vacancy.ts";
import { page } from "$app/state";
import type { PageProps } from "./$types";

let { data }: PageProps = $props();
const actor = $derived(data.actor);

const SPANS: { span: ScheduleSpan; label: string }[] = [
	{ span: "week", label: "7 日間" },
	{ span: "month", label: "今月" },
	{ span: "next", label: "来月" },
];
let span = $state<ScheduleSpan>("week");
// 「今日」は開いた端末の時計で決める（HTML はキャッシュから配るので、サーバーが描いた日付は古いことがある）
let now = $state<Date | null>(null);
$effect(() => {
	now = new Date();
});

const url = $derived(`${page.url.origin}/@${actor.handle}`);
const range = $derived(now && scheduleRange(span, now));
const days = $derived(
	range && now
		? scheduleDays(
				data.events,
				range,
				actor.handle,
				// ハコが空きを出していれば、空いている日も並べる（告知がそのまま募集になる）
				vacantDays(data.events, actor.handle, actor.openDays, now),
			)
		: [],
);
const heading = $derived(range ? `${actor.name} ${range.label}の予定` : "");
const text = $derived(
	range ? scheduleText(actor.name, range.label, days, url) : "",
);

const image = $derived(
	range && {
		name: actor.name,
		label: range.label,
		days,
		url,
		shortUrl: `${page.url.host}/@${actor.handle}`,
	},
);
let canvas = $state<HTMLCanvasElement>();
$effect(() => {
	if (canvas && image) drawSchedule(canvas, image);
});
// 店に置く札（QR）
let card = $state<HTMLCanvasElement>();
$effect(() => {
	if (card && image) drawCard(card, image);
});

// 紙に刷る。予定は白地に黒で描き直した 1 枚、札はそのまま。刷るあいだだけ、その画像を紙（.print-sheet）に置く
let printing = $state<{ what: "schedule" | "card"; src: string } | null>(null);
let sheet = $state<HTMLElement>();
async function print(what: "schedule" | "card") {
	if (!image || !card) return;
	let from = card;
	if (what === "schedule") {
		from = document.createElement("canvas");
		drawSchedule(from, image, true);
	}
	printing = { what, src: from.toDataURL("image/png") };
	await tick();
	await printSheet(sheet, () => {
		printing = null;
	});
}

const pngFile = () =>
	new Promise<File | null>((resolve) => {
		if (!canvas) return resolve(null);
		canvas.toBlob(
			(blob) =>
				resolve(
					blob &&
						new File([blob], `${actor.handle}-${span}.png`, {
							type: "image/png",
						}),
				),
			"image/png",
		);
	});
async function save() {
	const file = await pngFile();
	if (!file) return;
	const a = document.createElement("a");
	a.href = URL.createObjectURL(file);
	a.download = file.name;
	a.click();
	URL.revokeObjectURL(a.href);
}
// 画像ファイルを渡せる端末（主にスマホ）でだけ、共有シートのボタンを出す
let canShare = $state(false);
$effect(() => {
	canShare = !!navigator.canShare?.({
		files: [new File([], "f.png", { type: "image/png" })],
	});
});
async function share() {
	const file = await pngFile();
	if (!file) return;
	try {
		// 画像を添えるとリンクを落とす共有先があるので、リンクは文に入れる
		await navigator.share({ files: [file], text: `${heading}\n${url}` });
	} catch {
		// 共有シートを閉じただけ
	}
}
let copied = $state(false);
async function copy() {
	await navigator.clipboard.writeText(text);
	copied = true;
}
</script>

<svelte:head>
	<title>{actor.name} の予定をまとめて告知する | ◱</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="mt-4 mb-8 flex flex-wrap items-end justify-between gap-3">
	<div>
		<p class="label">まとめて告知する · @{actor.handle}</p>
		<h1 class="mt-2 text-2xl">{actor.name}</h1>
	</div>
	<a href="/@{actor.handle}" class="btn">ページを見る ›</a>
</div>

{#snippet printButton(what: 'schedule' | 'card', label: string)}
	<button type="button" class="btn gap-2" onclick={() => print(what)}><svg viewBox="0 0 24 24" class="h-4 w-4 shrink-0" fill="currentColor" fill-rule="evenodd" aria-hidden="true"><path d={PRINT_ICON} /></svg>{label}</button>
{/snippet}

<!-- 刷るあいだだけ置く紙（画面には出さない） -->
{#if printing}
	<div class="print-sheet hidden" bind:this={sheet}><img src={printing.src} alt="" /></div>
{/if}

<div class="mb-8 flex flex-wrap items-center gap-2">
	{#each SPANS as s (s.span)}
		<button type="button" class="chip {span === s.span ? 'chip-tape' : 'chip-plain'}" aria-pressed={span === s.span} onclick={() => { span = s.span; copied = false; }}>{s.label}</button>
	{/each}
</div>

<div class="detail-cols">
	<section class="mb-12">
		<div class="section-head"><h2 class="section-title text-[1.25rem]">画像</h2></div>
		<canvas bind:this={canvas} class="h-auto w-full" aria-label="{heading}の画像"></canvas>
		<div class="mt-5 flex flex-wrap gap-3">
			<button type="button" class="btn btn-primary" onclick={save}>画像を保存</button>
			{#if canShare}<button type="button" class="btn" onclick={share}>画像つきで共有</button>{/if}
			{@render printButton('schedule', '紙に刷る')}
		</div>

		<div class="section-head mt-12"><h2 class="section-title text-[1.25rem]">店に置く札</h2></div>
		<p class="mb-4 text-sm text-muted">読むとこのページが開く QR です。刷って、店の卓や壁に置けます。</p>
		<canvas bind:this={card} class="h-auto w-full max-w-[14rem]" aria-label="{actor.name}のページへ飛ぶ QR の札"></canvas>
		<div class="mt-5 flex flex-wrap gap-3">
			{@render printButton('card', '札を刷る')}
		</div>
	</section>

	<section class="mb-12 min-w-0">
		<div class="section-head"><h2 class="section-title text-[1.25rem]">告知文</h2></div>
		<Field label="貼り付ける文">
			<textarea readonly rows={Math.min(16, text.split('\n').length + 1)} class="input text-sm" onfocus={(e) => e.currentTarget.select()}>{text}</textarea>
		</Field>
		<div class="mt-5 flex flex-wrap gap-3">
			<button type="button" class="btn btn-primary" onclick={copy}>{copied ? 'コピーしました' : '文をコピー'}</button>
			<a href={xShareUrl(heading, url)} class="btn" rel="noopener" aria-label="X に貼る"><svg viewBox="0 0 24 24" class="h-4 w-4 shrink-0" fill="currentColor" aria-hidden="true"><path d={SNS_ICON.x} /></svg>に貼る</a>
			<a href={misskeyShareUrl(text.slice(0, -url.length - 1), url)} class="btn" rel="noopener" aria-label="Misskey に貼る"><svg viewBox="0 0 24 24" class="h-4 w-4 shrink-0" fill="currentColor" aria-hidden="true"><path d={MISSKEY_ICON} /></svg>に貼る</a>
		</div>
		<p class="mt-4 text-xs text-dim">X は字数が限られるので、見出しとリンクだけを入れます。画像は、保存してからポストに添えてください。</p>
	</section>
</div>
