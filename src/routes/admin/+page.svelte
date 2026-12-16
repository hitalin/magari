<script lang="ts">
import type { PageProps } from "./$types";

let { data }: PageProps = $props();
const bot = $derived(data.bot);
</script>

<svelte:head>
	<title>運営の画面 | ◱</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="section-head"><h1 class="section-title">概要</h1></div>

<!-- 手を入れる必要があるものを先に。数は、押すとその画面へ行く -->
<div class="mt-4 grid gap-4 sm:grid-cols-2">
	<a href="/admin/abuses" class="panel block p-5">
		<p class="label">対応待ちの連絡</p>
		<p class="mt-2 text-3xl font-bold tabular-nums">{data.openReports}</p>
		</a>

	<a href="/admin/moderation" class="panel block p-5">
		<p class="label">非表示にしているもの</p>
		<p class="mt-2 text-3xl font-bold tabular-nums">{data.hidden}</p>
	</a>

	<a href="/admin/bot" class="panel block p-5">
		<p class="label">X の投稿</p>
		<p class="mt-2 text-lg font-bold">
			{#if !bot.enabled}無効
			{:else if !bot.connected}つないでいません
			{:else if bot.paused}止めています
			{:else}動いています{/if}
		</p>
		<p class="mt-2 text-sm text-muted">
			{#if bot.lastDay}{bot.today ? "きょう" : bot.lastDay} {bot.sent} 本{#if bot.trouble} · 出せなかった・不明 {bot.trouble} 本{/if}{:else}まだ投稿していません{/if}
			· 画像 {bot.imagesOff ? "なし" : "あり"}
		</p>
	</a>

	<div class="panel p-5">
		<p class="label">きょう始まる会</p>
		<p class="mt-2 text-3xl font-bold tabular-nums">{data.todayEvents}</p>
		<p class="mt-2 text-sm"><a class="underline" href="/events">一覧を見る</a></p>
	</div>

	<div class="panel p-5">
		<p class="label">取り込み</p>
		{#if data.failing.length}
			<p class="mt-2 text-lg font-bold">予定表を読めていない所 {data.failing.length} 件</p>
			<ul class="mt-2 space-y-1 text-sm">
				{#each data.failing as f (f.handle)}
					<li><a class="underline" href="/@{f.handle}">{f.name}</a> <span class="text-muted">続けて {f.fails} 回</span></li>
				{/each}
			</ul>
		{:else}
			<p class="mt-2 text-lg font-bold">どの予定表も読めています</p>
		{/if}
	</div>
</div>
