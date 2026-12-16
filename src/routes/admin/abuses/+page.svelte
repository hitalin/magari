<script lang="ts">
import Empty from "#lib/components/Empty.svelte";
import { REPORT_KIND_LABEL } from "#lib/report-form.ts";
import type { PageProps } from "./$types";

let { data, form }: PageProps = $props();
const open = $derived(data.reports.filter((r) => !r.handledAt));
const done = $derived(data.reports.filter((r) => r.handledAt));
const fmt = new Intl.DateTimeFormat("ja-JP", {
	dateStyle: "medium",
	timeStyle: "short",
	timeZone: "Asia/Tokyo",
});
</script>

<svelte:head>
	<title>運営への連絡 | イベントカレンダー◱</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<!-- 連絡 1 件。カードに置くのは、押すだけで済む操作（非表示・対応済み・消す）だけ。入力が要る操作は下の節でする -->
{#snippet card(r: (typeof data.reports)[number])}
	<article class="panel p-5">
		<p class="label">{REPORT_KIND_LABEL[r.kind]} · {fmt.format(r.createdAt)}{#if r.handledAt} · 対応済み {fmt.format(r.handledAt)}{/if}</p>
		{#if r.about}<p class="mt-2 font-mono text-sm">{r.about}</p>{/if}
		<p class="mt-2 text-sm">{r.name} · 返信先 <span class="font-mono">{r.contact}</span></p>
		<p class="mt-3 text-sm whitespace-pre-wrap">{r.body}</p>
		{#if r.note}<p class="mt-3 text-sm text-muted">対応: {r.note}</p>{/if}
		<div class="mt-4 flex flex-wrap items-end gap-3">
			{#if !r.handledAt}
				{#if r.canHide}
					<form method="POST" action="?/hide">
						<input type="hidden" name="target" value={r.about} />
						<button type="submit" class="btn btn-primary text-xs">対象を非表示にする</button>
					</form>
				{/if}
				<form method="POST" action="?/handle" class="flex flex-wrap items-end gap-2">
					<input type="hidden" name="id" value={r.id} />
					<input name="note" maxlength="500" class="input max-w-xs text-sm" placeholder="何をしたか" aria-label="何をしたか" />
					<button type="submit" class="btn text-xs">対応済みにする</button>
				</form>
			{/if}
			<form method="POST" action="?/deleteReport" class="ml-auto" onsubmit={(e) => { if (!confirm('この連絡を記録ごと消しますか？')) e.preventDefault(); }}>
				<input type="hidden" name="id" value={r.id} />
				<button type="submit" class="text-xs text-muted hover:text-accent-ink">消す</button>
			</form>
		</div>
	</article>
{/snippet}

{#if form?.hideError}<p class="notice" role="alert">{form.hideError}</p>{/if}

<section class="mt-6">
	<div class="section-head"><h1 class="section-title">運営への連絡</h1></div>
	{#if open.length === 0}
		<Empty title="対応待ちの連絡はありません。" />
	{:else}
		<div class="space-y-4">
			{#each open as r (r.id)}{@render card(r)}{/each}
		</div>
	{/if}
	<!-- 済んだものは畳んでおく -->
	{#if done.length}
		<details class="mt-6">
			<summary class="cursor-pointer text-sm text-muted hover:text-accent-ink">対応済み {done.length} 件</summary>
			<div class="mt-4 space-y-4 opacity-70">
				{#each done as r (r.id)}{@render card(r)}{/each}
			</div>
		</details>
	{/if}
</section>
