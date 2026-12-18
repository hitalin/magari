<script lang="ts">
import type { PageProps } from "./$types";

let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>{data.title} の告知の URL を差し替える | イベントカレンダー◱</title>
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


	<form method="POST" action="?/save" class="mt-8 space-y-4 border-t border-line pt-6">
		{#if form?.error}<p class="notice" role="alert">{form.error}</p>{/if}
		<label class="block text-sm">
			<span class="text-muted">告知の URL（空にすると、予定表から拾った URL に戻ります）</span>
			<input name="url" value={form?.url ?? data.override ?? ''} class="input mt-1" inputmode="url" autocapitalize="off" spellcheck="false" placeholder="https://" />
		</label>
		<button type="submit" class="btn btn-primary">保存</button>
	</form>

	{#if data.flyers.length}
		<form method="POST" action="?/removeFlyer" class="mt-8 border-t border-line pt-6">
			<h2 class="section-sub">フライヤー</h2>
			<p class="mt-3 mb-4 text-sm text-muted">告知のポストから写した画像です。この会と関係のない画像は、1 枚ずつ消せます（消した画像は戻せません。写し直すには、告知の URL を保存し直します）。</p>
			{#if form && 'removed' in form}<p class="mb-4 notice notice-done" role="status">消しました。</p>{/if}
			<ul class="flex flex-wrap items-end gap-4">
				{#each data.flyers as f, i (f.key)}
					<li class="w-[8rem]">
						<img src={f.url} alt="今のフライヤー {i + 1} 枚目" class="mb-2 w-full border border-line" />
						<button type="submit" name="key" value={f.key} class="btn btn-sm">消す</button>
					</li>
				{/each}
			</ul>
		</form>
	{/if}
</section>
