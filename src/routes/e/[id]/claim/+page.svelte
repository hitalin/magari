<script lang="ts">
import type { PageProps } from "./$types";

let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>{data.title} を引き取る | ◱</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<section class="mt-6 max-w-md">
	<p class="label"><a href="/e/{data.id}" class="hover:text-accent-ink">‹ {data.title}</a></p>
	<h1 class="mt-2 text-2xl">会を引き取る</h1>
	<p class="mt-3 text-sm text-muted">
		店の予定表に、この会の告知として書かれている X（<a href="https://x.com/{data.x}" class="underline underline-offset-2 hover:text-accent-ink" rel="noopener">@{data.x}</a>）でログインしている人に、この会をその場でお渡しします。確かめるために、いまの ID を X に問い合わせます。投稿はしません。
	</p>

	<div class="mt-8 space-y-4 border-t border-line pt-6">
		{#if form?.error}<p class="rounded-sm bg-accent-soft px-4 py-2 text-sm text-accent-ink" role="alert">{form.error}</p>{/if}
		{#if data.loggedIn}
			<form method="POST"><button type="submit" class="btn btn-primary">@{data.x} として引き取る</button></form>
		{:else}
			<a href="/login?next={encodeURIComponent(`/e/${data.id}/claim`)}" class="btn btn-primary">@{data.x} でログインする</a>
		{/if}
		<p class="text-xs text-dim">引き取ると、あなたが主催として載り、題や説明を直せて、フライヤーを付けられます。そのあとは店の予定表から写さないので、日時の変更や中止は自分で直してください。</p>
	</div>

	<p class="mt-6 text-sm text-muted">
		この X を使えない方は<a href="/contact?kind=claim&about=/e/{data.id}" class="underline underline-offset-2 hover:text-accent-ink">運営への連絡</a>から。載せたくない方は<a href="/contact?kind=takedown&about=/e/{data.id}" class="underline underline-offset-2 hover:text-accent-ink">掲載の取り下げ</a>を。
	</p>
</section>
