<script lang="ts">
import Field from "#lib/components/Field.svelte";
import type { PageProps } from "./$types";

let { form }: PageProps = $props();
</script>

<svelte:head>
	<title>ページの管理 | イベントカレンダー◱</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<section class="mt-6" id="handover">
	<div class="section-head"><h1 class="section-title">ページの引き取り</h1></div>
	<p class="mb-6 text-sm text-muted">本人だと確かめてから、ハコ・団体のページの管理者に加えます。相手は先にログインして、自分のページを作っている必要があります。</p>
	<form method="POST" action="?/handover" class="panel grid gap-4 p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
		{#if form?.handoverError}<p class="notice sm:col-span-3" role="alert">{form.handoverError}</p>{/if}
		{#if form?.handoverDone}<p class="notice notice-done sm:col-span-3" role="status">{form.handoverDone}</p>{/if}
		<Field label="ページ"><input name="page" required class="input" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="ハコ・団体の @ID" /></Field>
		<Field label="渡す人"><input name="person" required class="input" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="その人の @ID" /></Field>
		<button type="submit" class="btn btn-primary">管理者に加える</button>
	</form>
</section>

<section class="mt-12">
	<div class="section-head"><h2 class="section-title">関係のメモの消去</h2></div>
	<p class="mb-6 text-sm text-muted">ハコ・団体・主催の管理者が書いた、主催どうしの関係のメモ。運営は中身を読めません。消してほしいと言われたら、書いた側のページのぶんをまとめて消します。</p>
	<form method="POST" action="?/purgeModerations" class="panel grid gap-4 p-5 sm:grid-cols-[1fr_auto] sm:items-end" onsubmit={(e) => { if (!confirm('このページのメモをすべて消しますか？戻せません。')) e.preventDefault(); }}>
		{#if form?.moderationsError}<p class="notice sm:col-span-2" role="alert">{form.moderationsError}</p>{/if}
		{#if form?.moderationsDone}<p class="notice notice-done sm:col-span-2" role="status">{form.moderationsDone}</p>{/if}
		<Field label="メモを書いたページ"><input name="handle" required class="input" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="@ID" /></Field>
		<button type="submit" class="btn">すべて消す</button>
	</form>
</section>
