<script lang="ts">
import Field from "#lib/components/Field.svelte";
import type { PageProps } from "./$types";

let { form }: PageProps = $props();
</script>

<svelte:head>
	<title>落書き | イベントカレンダー◱</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<section class="mt-6">
	<div class="section-head"><h1 class="section-title">落書きの上塗り</h1></div>
	<p class="mb-6 text-sm text-muted">壁をまるごと上塗りします。今ある落書きはすべて配られなくなり、戻せません。ページや会の壁は、持ち主も自分で上塗りできます。</p>
	<form method="POST" action="?/paint" class="panel grid gap-4 p-5 sm:grid-cols-[1fr_auto] sm:items-end" onsubmit={(e) => { if (!confirm('この壁をまるごと上塗りしますか？戻せません。')) e.preventDefault(); }}>
		{#if form?.paintError}<p class="notice sm:col-span-2" role="alert">{form.paintError}</p>{/if}
		{#if form?.paintDone}<p class="notice notice-done sm:col-span-2" role="status">{form.paintDone}</p>{/if}
		<Field label="壁のあるページか会"><input name="target" required class="input" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="@ID か会の URL" /></Field>
		<button type="submit" class="btn">上塗りする</button>
	</form>
	<form method="POST" action="?/paint" class="mt-4" onsubmit={(e) => { if (!confirm('共有の地面をまるごと上塗りしますか？全ページの落書きが消え、戻せません。')) e.preventDefault(); }}>
		<input type="hidden" name="ground" value="1" />
		<button type="submit" class="btn text-accent-ink">共有の地面を上塗りする</button>
	</form>
	<p class="mt-8 mb-6 text-sm text-muted">壁を閉じると、そのページや会には落書きできなくなります（今ある落書きは上塗りされます）。管理者のいないページの壁は、ここでしか閉じられません。</p>
	<form method="POST" action="?/wall" class="panel grid gap-4 p-5 sm:grid-cols-[1fr_auto_auto] sm:items-end">
		{#if form?.wallError}<p class="notice sm:col-span-3" role="alert">{form.wallError}</p>{/if}
		{#if form?.wallDone}<p class="notice notice-done sm:col-span-3" role="status">{form.wallDone}</p>{/if}
		<Field label="壁のあるページか会"><input name="target" required class="input" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="@ID か会の URL" /></Field>
		<button type="submit" class="btn">壁を閉じる</button>
		<button type="submit" name="open" value="1" class="btn">壁を開ける</button>
	</form>
</section>
