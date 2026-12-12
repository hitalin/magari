<script lang="ts">
import { onMount } from "svelte";
import { authClient } from "#lib/auth-client.ts";
import type { PageProps } from "./$types";

let { data, form }: PageProps = $props();
let busy = $state(false);
let formEl = $state<HTMLFormElement>();

// 「ログインして引き取る」を押した印。X から戻ったところで、もう一度押させずに引き取る。
// 印はこのタブにだけ置く。よそのサイトからは置けないので、リンクを踏ませるだけでは引き取らせられない
const INTENT = "claim";
onMount(() => {
	const wanted = sessionStorage.getItem(INTENT) === `/claim/${data.handle}`;
	sessionStorage.removeItem(INTENT);
	if (wanted && data.loggedIn) {
		busy = true;
		formEl?.requestSubmit();
	}
});

// ログインの画面を挟まず、ここからそのまま X へ。引き取りに使えるのは X だけ
async function x() {
	busy = true;
	sessionStorage.setItem(INTENT, `/claim/${data.handle}`);
	await authClient.signIn.social({
		provider: "twitter",
		callbackURL: `/claim/${data.handle}`,
	});
}
</script>

<!-- X の許可画面から「戻る」で帰ってきたときに、押せないままにしない -->
<svelte:window onpageshow={() => (busy = false)} />

<svelte:head>
	<title>{data.name} のページを引き取る | ◱</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<section class="mt-6 max-w-md">
	<p class="label"><a href="/@{data.handle}" class="hover:text-accent-ink">‹ {data.name} · @{data.handle}</a></p>
	<h1 class="mt-2 text-2xl">ページを引き取る</h1>
	<p class="mt-3 text-sm text-muted">
		店の X（<a href="https://x.com/{data.x}" class="underline underline-offset-2 hover:text-accent-ink" rel="noopener">@{data.x}</a>）でログインしている方に、その場でこのページをお渡しします。
	</p>

	<div class="mt-8 space-y-4 border-t border-line pt-6">
		{#if form?.error}<p class="rounded-sm bg-accent-soft px-4 py-2 text-sm text-accent-ink" role="alert">{form.error}</p>{/if}
		{#if data.loggedIn}
			<form method="POST" bind:this={formEl}><button type="submit" class="btn btn-primary" disabled={busy}>{busy ? '引き取っています…' : `@${data.x} として引き取る`}</button></form>
		{:else if data.xEnabled}
			<button type="button" class="btn btn-primary" onclick={x} disabled={busy}>@{data.x} でログインする</button>
		{:else}
			<a href="/login?next={encodeURIComponent(`/claim/${data.handle}`)}" class="btn btn-primary">@{data.x} でログインする</a>
		{/if}
		<p class="text-xs text-dim">引き取ったあとのことは<a href="/owners" class="underline underline-offset-2 hover:text-accent-ink">お店・団体の方へ</a>に。</p>
	</div>

	<p class="mt-6 text-sm text-muted">
		店の X を使えない方は<a href="/contact?kind=claim&about=@{data.handle}" class="underline underline-offset-2 hover:text-accent-ink">運営への連絡</a>から。載せたくない方は<a href="/contact?kind=takedown&about=@{data.handle}" class="underline underline-offset-2 hover:text-accent-ink">掲載の取り下げ</a>を。
	</p>
</section>
