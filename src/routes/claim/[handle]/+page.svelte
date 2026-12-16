<script lang="ts">
import { onMount } from "svelte";
import { authClient, startMiAuth } from "#lib/auth-client.ts";
import type { PageProps } from "./$types";

let { data, form }: PageProps = $props();
let busy = $state(false);
let error = $state<string | null>(null);
// 引き取りに使うアカウントの呼び名
const who = $derived(data.x ? `@${data.x}` : `@${data.misskey}`);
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

// ログインの画面を挟まず、ここからそのまま X か Misskey へ。引き取りに使えるのは、控えてあるアカウントだけ
async function x() {
	busy = true;
	sessionStorage.setItem(INTENT, `/claim/${data.handle}`);
	await authClient.signIn.social({
		provider: "twitter",
		callbackURL: `/claim/${data.handle}`,
		errorCallbackURL: `/claim/${data.handle}`,
	});
}
// ログイン中に押すと、いまのユーザーにその Misskey をつないで戻ってくる
async function misskey() {
	if (!data.misskey) return;
	busy = true;
	error = null;
	const res = await startMiAuth(
		data.misskey.split("@")[1],
		`/claim/${data.handle}`,
	);
	if ("error" in res) {
		busy = false;
		error = res.error;
		return;
	}
	sessionStorage.setItem(INTENT, `/claim/${data.handle}`);
	location.href = res.url;
}
</script>

<!-- X の許可画面から「戻る」で帰ってきたときに、押せないままにしない -->
<svelte:window onpageshow={() => (busy = false)} />

<svelte:head>
	<title>{data.name} のページを引き取る | イベントカレンダー◱</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<section class="mt-6 max-w-md">
	<p class="label"><a href="/@{data.handle}" class="hover:text-accent-ink">‹ {data.name} · @{data.handle}</a></p>
	<h1 class="mt-2 text-2xl">ページを引き取る</h1>
	<p class="mt-3 text-sm text-muted">
		{#if data.x}店の X（<a href="https://x.com/{data.x}" class="underline underline-offset-2 hover:text-accent-ink" rel="noopener">@{data.x}</a>）{/if}{#if data.x && data.misskey}か{/if}{#if data.misskey}公式の Misskey（<a href="https://{data.misskey.split('@')[1]}/@{data.misskey.split('@')[0]}" class="underline underline-offset-2 hover:text-accent-ink" rel="noopener">@{data.misskey}</a>）{/if}でログインしている方に、その場でこのページをお渡しします。
	</p>

	<div class="mt-8 space-y-4 border-t border-line pt-6">
		{#if form?.error ?? error}<p class="notice" role="alert">{form?.error ?? error}</p>{/if}
		{#if data.loggedIn}
			<form method="POST" bind:this={formEl}><button type="submit" class="btn btn-primary" disabled={busy}>{busy ? '引き取っています…' : `${who} として引き取る`}</button></form>
			<!-- ログイン中でも、まだつないでいなければここからつなげる -->
			{#if data.misskey}<button type="button" class="btn" onclick={misskey} disabled={busy}>@{data.misskey} をつないで引き取る</button>{/if}
		{:else}
			{#if data.x}
				{#if data.xEnabled}
					<button type="button" class="btn btn-primary" onclick={x} disabled={busy}>@{data.x} でログインする</button>
				{:else}
					<a href="/login?next={encodeURIComponent(`/claim/${data.handle}`)}" class="btn btn-primary">@{data.x} でログインする</a>
				{/if}
			{/if}
			{#if data.misskey}<button type="button" class="btn {data.x ? '' : 'btn-primary'}" onclick={misskey} disabled={busy}>@{data.misskey} でログインする</button>{/if}
		{/if}
		<p class="text-xs text-dim">引き取ったあとのことは<a href="/owners" class="underline underline-offset-2 hover:text-accent-ink">お店・団体の方へ</a>に。</p>
	</div>

	<p class="mt-6 text-sm text-muted">
		店のアカウントを使えない方は<a href="/contact?kind=claim&about=@{data.handle}" class="underline underline-offset-2 hover:text-accent-ink">運営への連絡</a>から。載せたくない方は<a href="/contact?kind=takedown&about=@{data.handle}" class="underline underline-offset-2 hover:text-accent-ink">掲載の取り下げ</a>を。
	</p>
</section>
