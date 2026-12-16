<script lang="ts">
import { REPORT_KIND_LABEL } from "#lib/report-form.ts";
import type { PageProps } from "./$types";

let { data }: PageProps = $props();
const bot = $derived(data.bot);
const botState = $derived(
	!bot.enabled
		? "無効"
		: !bot.connected
			? "つないでいません"
			: bot.paused
				? "止めています"
				: "動いています",
);
// いま手を入れるもの。無ければ、その旨だけを出す
const todo = $derived([
	...(data.openReports
		? [
				{
					href: "/admin/abuses",
					text: `連絡が ${data.openReports} 件、対応を待っています`,
				},
			]
		: []),
	...(bot.trouble
		? [
				{
					href: "/admin/bot",
					text: `X の投稿に、出せなかった・送れたか分からないものが ${bot.trouble} 本あります`,
				},
			]
		: []),
	...(bot.enabled && !bot.connected
		? [
				{
					href: "/admin/bot",
					text: "X をつないでいないので、投稿が止まっています",
				},
			]
		: []),
	...(data.failing.length
		? [
				{
					href: "#import",
					text: `予定表を読めていない取り込み元が ${data.failing.length} 件あります`,
				},
			]
		: []),
]);
const sum = (rows: { n: number }[]) => rows.reduce((a, r) => a + r.n, 0);
// 「2026-12-17」を「12/17(木)」に
const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];
const short = (day: string) => {
	const [, m, d] = day.split("-").map(Number);
	return `${m}/${d}(${WEEKDAYS[new Date(`${day}T00:00:00Z`).getUTCDay()]})`;
};
const fmt = new Intl.DateTimeFormat("ja-JP", {
	dateStyle: "short",
	timeStyle: "short",
	timeZone: "Asia/Tokyo",
});
</script>

<svelte:head>
	<title>運営の画面 | イベントカレンダー◱</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<!-- 日ごとの数。数は右に字で出し、棒は多い少ないを見比べるためだけに添える -->
{#snippet bars(rows: { day: string; n: number }[], unit: string)}
	{@const max = Math.max(1, ...rows.map((r) => r.n))}
	<table class="mt-3 w-full text-sm">
		<tbody>
			{#each rows as r (r.day)}
				<tr>
					<th scope="row" class="w-20 py-1 pr-3 text-left font-normal whitespace-nowrap text-muted tabular-nums">{short(r.day)}</th>
					<td class="py-1">
						<div class="h-2 min-w-0.5 rounded-r-sm bg-accent" style:width="{(r.n / max) * 100}%" class:opacity-0={r.n === 0}></div>
					</td>
					<td class="w-16 py-1 pl-3 text-right whitespace-nowrap tabular-nums">{r.n}<span class="text-muted"> {unit}</span></td>
				</tr>
			{/each}
		</tbody>
	</table>
{/snippet}

<div class="section-head"><h1 class="section-title">概要</h1></div>

<!-- いま手を入れるものを、いちばん上に -->
{#if todo.length}
	<ul class="mt-4 space-y-2">
		{#each todo as t (t.text)}
			<li><a href={t.href} class="notice block">{t.text} ›</a></li>
		{/each}
	</ul>
{:else}
	<p class="mt-4 text-sm text-muted">いま対応が必要なものはありません。</p>
{/if}

<!-- 大きな数 -->
<div class="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
	<a href="/admin/abuses" class="panel block p-4">
		<p class="label">対応待ちの連絡</p>
		<p class="mt-1 text-3xl font-bold tabular-nums">{data.openReports}</p>
	</a>
	<a href="/events" class="panel block p-4">
		<p class="label">きょう始まる会</p>
		<p class="mt-1 text-3xl font-bold tabular-nums">{data.coming[0].n}</p>
		<p class="mt-1 text-xs text-muted">人が載せた会 {data.coming[0].byPeople}</p>
	</a>
	<div class="panel p-4">
		<p class="label">見られた数（7 日）</p>
		<p class="mt-1 text-3xl font-bold tabular-nums">{sum(data.seen)}</p>
		<p class="mt-1 text-xs text-muted">きょう {data.seen.at(-1)?.n ?? 0}</p>
	</div>
	<div class="panel p-4">
		<p class="label">ログインした人</p>
		<p class="mt-1 text-3xl font-bold tabular-nums">{data.people}</p>
		<p class="mt-1 text-xs text-muted">この 7 日に +{data.joined}</p>
	</div>
</div>

<div class="mt-4 grid gap-4 lg:grid-cols-2">
	<section class="panel p-5">
		<h2 class="label">この先 7 日に始まる会</h2>
		{@render bars(data.coming, "件")}
		<p class="mt-3 text-xs text-muted">合わせて {sum(data.coming)} 件。うち人が載せた会 {data.coming.reduce((a, r) => a + r.byPeople, 0)} 件</p>
	</section>

	<section class="panel p-5">
		<h2 class="label">見られた数（ログインしていない人のぶん）</h2>
		{@render bars(data.seen, "回")}
		<p class="mt-3 text-xs text-muted">ページと会が開かれた回数の合計</p>
	</section>

	<section class="panel p-5">
		<h2 class="label">きょうの会の投稿（X）</h2>
		<p class="mt-2 text-lg font-bold">{botState}</p>
		<dl class="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
			<dt class="text-muted">最後の投稿</dt>
			<dd>{#if bot.lastDay}{bot.today ? "きょう" : short(bot.lastDay)} {bot.sent} 本{#if bot.trouble}（ほかに出せなかった・不明 {bot.trouble} 本）{/if}{:else}まだありません{/if}</dd>
			<dt class="text-muted">残高</dt>
			<dd class="tabular-nums">{bot.balance === null ? "まだ読めていません" : `$${bot.balance}`}</dd>
			<dt class="text-muted">画像</dt>
			<dd>{bot.imagesOff ? "付けない" : "付ける"}</dd>
			<dt class="text-muted">Misskey</dt>
			<dd>{bot.misskey}</dd>
		</dl>
		<p class="mt-4 text-sm"><a class="underline" href="/admin/bot">投稿を見る・操作する ›</a></p>
	</section>

	<section class="panel p-5" id="import">
		<h2 class="label">取り込み</h2>
		{#if data.failing.length}
			<p class="mt-2 text-lg font-bold">読めていない予定表 {data.failing.length} / {data.sources}</p>
			<ul class="mt-3 space-y-1 text-sm">
				{#each data.failing as f (f.handle)}
					<li><a class="underline" href="/@{f.handle}">{f.name}</a> <span class="text-muted">続けて {f.fails} 回</span></li>
				{/each}
			</ul>
		{:else}
			<p class="mt-2 text-lg font-bold">{data.sources} の予定表を、どれも読めています</p>
		{/if}
		<p class="mt-3 text-xs text-muted">載っているページ: ハコ {data.spaces} · 団体 {data.groups}</p>
	</section>

	<section class="panel p-5">
		<h2 class="label">対応待ちの連絡</h2>
		{#if data.latestReports.length}
			<ul class="mt-3 space-y-2 text-sm">
				{#each data.latestReports as r (r.id)}
					<li class="flex flex-wrap gap-x-3">
						<span>{REPORT_KIND_LABEL[r.kind]}</span>
						{#if r.about}<span class="font-mono break-all">{r.about}</span>{/if}
						<span class="text-muted">{fmt.format(r.createdAt)}</span>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="mt-2 text-sm text-muted">ありません。</p>
		{/if}
		<p class="mt-4 text-sm"><a class="underline" href="/admin/abuses">連絡を見る ›</a></p>
	</section>

	<section class="panel p-5">
		<h2 class="label">掲載の制限</h2>
		<dl class="mt-3 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
			<dt class="text-muted">非表示にしているもの</dt>
			<dd class="text-right tabular-nums">{data.hidden}</dd>
			<dt class="text-muted">写さない主催（運営が控えた語）</dt>
			<dd class="text-right tabular-nums">{data.blockedTitles}</dd>
			<dt class="text-muted">自分で掲載をやめた主催</dt>
			<dd class="text-right tabular-nums">{data.optOuts}</dd>
		</dl>
		<p class="mt-4 text-sm"><a class="underline" href="/admin/moderation">掲載の制限を見る ›</a></p>
	</section>
</div>
