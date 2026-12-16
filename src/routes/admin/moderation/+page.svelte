<script lang="ts">
import Field from "#lib/components/Field.svelte";
import type { PageProps } from "./$types";

let { data, form }: PageProps = $props();
const fmt = new Intl.DateTimeFormat("ja-JP", {
	dateStyle: "medium",
	timeStyle: "short",
	timeZone: "Asia/Tokyo",
});
</script>

<svelte:head>
	<title>掲載の制限 | イベントカレンダー◱</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<section class="mt-6">
	<div class="section-head"><h1 class="section-title">非表示</h1></div>
	<p class="mb-6 text-sm text-muted">消さずに隠すので、いつでも戻せます。ページを隠すと、そこで開かれる間と、そこが主催の間も隠れます。繰り返しの間は、どの回を指しても、その繰り返しの回すべてに効きます。</p>
	<form method="POST" action="?/hide" class="panel flex flex-wrap items-end gap-4 p-5">
		{#if form?.hideError}<p class="w-full notice" role="alert">{form.hideError}</p>{/if}
		<div class="min-w-0 flex-1"><Field label="対象"><input name="target" required class="input" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="@ID か、間の URL" /></Field></div>
		<button type="submit" class="btn btn-primary">非表示にする</button>
	</form>
	{#if data.hidden.length}
		<ul class="mt-6 space-y-2">
			{#each data.hidden as h (h.target)}
				<li class="panel flex flex-wrap items-center gap-3 p-3 text-sm">
					<span class="font-mono">{h.target}</span>
					<span>{h.label}</span>
					<span class="text-muted">{fmt.format(h.hiddenAt)} から</span>
					<form method="POST" action="?/unhide" class="ml-auto">
						<input type="hidden" name="target" value={h.target} />
						<button type="submit" class="btn text-xs">戻す</button>
					</form>
				</li>
			{/each}
		</ul>
	{/if}
</section>

<section class="mt-12">
	<div class="section-head"><h2 class="section-title">掲載拒否リスト</h2></div>
	<p class="mb-6 text-sm text-muted">入れた ID のページは、だれも作れません（取り込みも飛ばします）。すでにあるページは消えません。</p>
	<form method="POST" action="?/block" class="panel grid gap-4 p-5 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
		{#if form?.error}<p class="notice sm:col-span-3" role="alert">{form.error}</p>{/if}
		<Field label="ID"><input name="handle" required class="input" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="@ID" /></Field>
		<Field label="メモ"><input name="note" maxlength="200" class="input" placeholder="いつ、だれの依頼か" /></Field>
		<button type="submit" class="btn btn-primary">拒否リストに入れる</button>
	</form>
	{#if data.blocked.length}
		<ul class="mt-6 space-y-2">
			{#each data.blocked as b (b.handle)}
				<li class="panel flex flex-wrap items-center gap-3 p-3 text-sm">
					<span class="font-mono">@{b.handle}</span>
					{#if b.note}<span class="text-muted">{b.note}</span>{/if}
					<form method="POST" action="?/unblock" class="ml-auto">
						<input type="hidden" name="handle" value={b.handle} />
						<button type="submit" class="btn text-xs">外す</button>
					</form>
				</li>
			{/each}
		</ul>
	{/if}
</section>

<section class="mt-12">
	<div class="section-head"><h2 class="section-title">写さない主催</h2></div>
	<p class="mb-6 text-sm text-muted">題にこの語が入った会は、次の取り込み（毎時）から写しません。すでに写した先の会も消えます。全角半角・大文字小文字・空白の違いは区別しません。</p>
	<form method="POST" action="?/blockTitle" class="panel grid gap-4 p-5 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
		{#if form?.titleError}<p class="notice sm:col-span-3" role="alert">{form.titleError}</p>{/if}
		<Field label="題に入る語"><input name="phrase" required maxlength="50" class="input" placeholder="主催の名前や会の名前" /></Field>
		<Field label="メモ"><input name="note" maxlength="200" class="input" placeholder="いつ、だれの依頼か" /></Field>
		<button type="submit" class="btn btn-primary">写さない</button>
	</form>
	{#if data.blockedTitles.length}
		<ul class="mt-6 space-y-2">
			{#each data.blockedTitles as b (b.phrase)}
				<li class="panel flex flex-wrap items-center gap-3 p-3 text-sm">
					<span>{b.phrase}</span>
					{#if b.note}<span class="text-muted">{b.note}</span>{/if}
					<form method="POST" action="?/unblockTitle" class="ml-auto">
						<input type="hidden" name="phrase" value={b.phrase} />
						<button type="submit" class="btn text-xs">外す</button>
					</form>
				</li>
			{/each}
		</ul>
	{/if}
</section>
