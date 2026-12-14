<script lang="ts">
import type { PageProps } from "./$types";

let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>{data.title} の告知の URL を差し替える | ◱</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<section class="mt-6 max-w-md">
	<p class="label"><a href="/e/{data.id}" class="hover:text-accent-ink">‹ {data.title}</a></p>
	<h1 class="mt-2 text-2xl">告知の URL を差し替える</h1>
	<p class="mt-3 text-sm text-muted">
		この会の「主催の告知」のリンク先です。予定表からは説明の最初のリンクを拾っているので、主催の告知でないことがあります。X のポストか Misskey のノートにすると、会のページにそのポストが埋め込まれ、画像が付いていればフライヤーになります。
	</p>
	<ul class="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">
		<li>入れるのは、<strong>主催本人が、この会について出している告知</strong>だけにしてください。</li>
		<li>主催から外してほしいと言われたら、すぐ戻してください（空にして保存すると、フライヤーも外れます）。</li>
	</ul>
	{#if data.imported}<p class="mt-3 break-all text-xs text-dim">予定表から拾った URL: {data.imported}</p>{/if}

	{#if data.candidates.length}
		<div class="mt-8 border-t border-line pt-6">
			<h2 class="text-sm">知らされた告知</h2>
			<p class="mt-1 text-xs text-muted">誰かが「この会の告知」として知らせてくれたポストです。主催やお店のポストと確かめられなかったので、まだ載せていません。開いて確かめ、合っていれば載せてください。どれも違えば、下の欄をそのまま保存すると片づきます。</p>
			<ul class="mt-3 space-y-2">
				{#each data.candidates as c (c)}
					<li class="panel flex flex-wrap items-center gap-3 p-3 text-sm">
						<a href={c} class="min-w-0 flex-1 break-all underline underline-offset-2 hover:text-accent-ink" rel="noopener nofollow" target="_blank">{c}</a>
						<form method="POST">
							<input type="hidden" name="url" value={c} />
							<button type="submit" class="btn text-xs">これを載せる</button>
						</form>
					</li>
				{/each}
			</ul>
		</div>
	{/if}

	<form method="POST" class="mt-8 space-y-4 border-t border-line pt-6">
		{#if form?.error}<p class="notice" role="alert">{form.error}</p>{/if}
		<label class="block text-sm">
			<span class="text-muted">告知の URL（空にすると、予定表から拾った URL に戻ります）</span>
			<input name="url" value={form?.url ?? data.override ?? ''} class="input mt-1" inputmode="url" autocapitalize="off" spellcheck="false" placeholder="https://" />
		</label>
		<button type="submit" class="btn btn-primary">保存</button>
	</form>
</section>
