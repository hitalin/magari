<script lang="ts">
import { onMount } from "svelte";
import { authClient } from "#lib/auth-client.ts";
import FirstPage from "#lib/components/FirstPage.svelte";
import type { PageProps } from "./$types";

let { data, form }: PageProps = $props();
let busy = $state(false);
let formEl = $state<HTMLFormElement>();

// 「ログインして引き取る」を押した印。X から戻ったところで、もう一度押させずに引き取る。
// 印はこのタブにだけ置く。よそのサイトからは置けないので、リンクを踏ませるだけでは引き取らせられない
const INTENT = "claim";
onMount(() => {
	const wanted = sessionStorage.getItem(INTENT) === `/e/${data.id}/claim`;
	sessionStorage.removeItem(INTENT);
	if (wanted && data.loggedIn && !data.first) {
		busy = true;
		formEl?.requestSubmit();
	}
});

// ログインの画面を挟まず、ここからそのまま X へ。引き取りに使えるのは X だけ
async function x() {
	busy = true;
	sessionStorage.setItem(INTENT, `/e/${data.id}/claim`);
	await authClient.signIn.social({
		provider: "twitter",
		callbackURL: `/e/${data.id}/claim`,
	});
}
</script>

<!-- X の許可画面から「戻る」で帰ってきたときに、押せないままにしない -->
<svelte:window onpageshow={() => (busy = false)} />

<svelte:head>
	<title>{data.title} を引き取る | ◱</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<section class="mt-6 max-w-md">
	<p class="label"><a href="/e/{data.id}" class="hover:text-accent-ink">‹ {data.title}</a></p>
	<h1 class="mt-2 text-2xl">会を引き取る</h1>
	<p class="mt-3 text-sm text-muted">
		店の予定表にこの会の告知として書かれている X（<a href="https://x.com/{data.x}" class="underline underline-offset-2 hover:text-accent-ink" rel="noopener">@{data.x}</a>）でログインしている方に、その場でこの会をお渡しします。
	</p>

	<div class="mt-8 space-y-4 border-t border-line pt-6">
		{#if form?.error}<p class="rounded-sm bg-accent-soft px-4 py-2 text-sm text-accent-ink" role="alert">{form.error}</p>{/if}
		{#if data.loggedIn}
			<form method="POST" bind:this={formEl} class="space-y-4">
				{#if data.first}{@const first = form?.first ?? data.first}<FirstPage handle={first.handle} name={first.name} />{/if}
				<button type="submit" class="btn btn-primary" disabled={busy}>{busy ? '引き取っています…' : `@${data.x} として引き取る`}</button>
			</form>
		{:else if data.xEnabled}
			<button type="button" class="btn btn-primary" onclick={x} disabled={busy}>@{data.x} でログインする</button>
		{:else}
			<a href="/login?next={encodeURIComponent(`/e/${data.id}/claim`)}" class="btn btn-primary">@{data.x} でログインする</a>
		{/if}
		<p class="text-xs text-dim">引き取ったあとは店の予定表から写さないので、日時の変更や中止は自分で直してください。くわしくは<a href="/eventers" class="underline underline-offset-2 hover:text-accent-ink">会を開く方へ</a>。</p>
	</div>

	<p class="mt-6 text-sm text-muted">
		この X を使えない方は<a href="/contact?kind=claim&about=/e/{data.id}" class="underline underline-offset-2 hover:text-accent-ink">運営への連絡</a>から。載せたくない方は<a href="/contact?kind=takedown&about=/e/{data.id}" class="underline underline-offset-2 hover:text-accent-ink">掲載の取り下げ</a>を。
	</p>
</section>
