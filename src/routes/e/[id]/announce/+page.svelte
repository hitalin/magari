<script lang="ts">
import type { PageProps } from "./$types";

let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>{data.title} の告知を知らせる | ◱</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<section class="mt-6 max-w-md">
	<p class="label"><a href="/e/{data.id}" class="hover:text-accent-ink">‹ {data.title}</a></p>
	<h1 class="mt-2 text-2xl">告知のポストを知らせる</h1>
	<p class="mt-3 text-sm text-muted">
		この会の告知のポスト（X のポストか Misskey のノート）を知っていたら、URL を教えてください。ログインは要りません。誰が知らせたかは残しません。
	</p>
	{#if data.byHost}<p class="notice mt-3">この会の主催としてログインしています。入れたポストが、そのまま告知になります（いま載っている告知も替わります）。</p>{/if}
	<ul class="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">
		<li>入れたポストは、すぐに会のページに載ります。画像が付いていれば、フライヤーになります。</li>
		<li>入れるのは、主催かお店が、この会について出しているポストだけにしてください。</li>
	</ul>

	<form method="POST" class="mt-8 space-y-4 border-t border-line pt-6">
		{#if form?.error}<p class="notice" role="alert">{form.error}</p>{/if}
		<label class="block text-sm">
			<span class="text-muted">告知のポストの URL</span>
			<input name="url" value={form?.url ?? ''} required class="input mt-1" inputmode="url" autocapitalize="off" spellcheck="false" placeholder="https://x.com/…/status/…" />
		</label>
		<button type="submit" class="btn btn-primary">知らせる</button>
	</form>
</section>
