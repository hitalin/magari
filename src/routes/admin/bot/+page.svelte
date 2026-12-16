<script lang="ts">
import Empty from "#lib/components/Empty.svelte";
import type { PageProps } from "./$types";

let { data, form }: PageProps = $props();
const STATE = {
	planned: "送る前",
	sending: "送れたか不明",
	sent: "投稿済み",
	failed: "出していない",
	deleted: "消した",
};
</script>

<svelte:head>
	<title>X の投稿 | ◱</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<h1 class="text-2xl font-bold">X の投稿</h1>
<p class="mt-2 text-sm text-muted">毎日 11:50 に、@{data.account} で「きょうの会」を投稿します。</p>

{#if form && "error" in form}<p class="mt-4 notice" role="alert">{form.error}</p>{/if}
{#if form && "result" in form}<p class="mt-4 notice whitespace-pre-wrap" role="status">{form.result}</p>{/if}

<section class="mt-8 panel space-y-4 p-5">
	<p class="text-sm">
		{#if !data.enabled}無効（X_POST_ENABLED が 1 ではありません）
		{:else if !data.connected}つないでいません
		{:else if data.paused}止めています
		{:else}動いています{/if}
		· 残高 {data.balance === null ? "読めません" : `$${data.balance}`}
		· 画像 {data.imagesOff ? "付けない" : "付ける"}
	</p>
	<div class="flex flex-wrap gap-3">
		<!-- X へ移るので、use:enhance は付けない -->
		<form method="POST" action="?/connect">
			<button type="submit" class="btn btn-primary text-xs" disabled={!data.configured}>{data.connected ? "X をつなぎ直す" : "X をつなぐ"}</button>
		</form>
		{#if data.connected}
			<form method="POST" action={data.paused ? "?/resume" : "?/pause"}>
				<button type="submit" class="btn text-xs">{data.paused ? "投稿を再開する" : "投稿を止める"}</button>
			</form>
			<form method="POST" action={data.imagesOff ? "?/imagesOn" : "?/imagesOff"}>
				<button type="submit" class="btn text-xs">{data.imagesOff ? "画像を付ける" : "画像を付けない"}</button>
			</form>
			<form method="POST" action="?/send" onsubmit={(e) => { if (!confirm('きょうの分を、いま X に投稿しますか？')) e.preventDefault(); }}>
				<button type="submit" class="btn text-xs">いま投稿する</button>
			</form>
			<form method="POST" action="?/reset" onsubmit={(e) => { if (!confirm('きょうの投稿を X から全部消して、やり直せるようにしますか？')) e.preventDefault(); }}>
				<button type="submit" class="btn text-xs">きょうの分をやり直す</button>
			</form>
			<form method="POST" action="?/disconnect" class="ml-auto" onsubmit={(e) => { if (!confirm('連携を切りますか？ これまでの投稿は、ここから消せなくなります')) e.preventDefault(); }}>
				<button type="submit" class="text-xs text-muted hover:text-accent-ink">連携を切る</button>
			</form>
		{/if}
	</div>
	<p class="text-xs text-muted">止めている間も、掲載をやめた人の会を載せた投稿は消します。</p>
</section>

<section class="mt-10">
	<h2 class="text-lg font-bold">これまでの投稿</h2>
	{#if data.posts.length}
		<ul class="mt-4 space-y-2">
			{#each data.posts as p (`${p.day}-${p.seq}`)}
				<li class="panel p-4">
					<p class="label">{p.day} · {p.seq + 1} 本目 · {STATE[p.state]}</p>
					<p class="mt-2 text-sm whitespace-pre-wrap">{p.text}</p>
					<div class="mt-3 flex flex-wrap items-center gap-3">
						{#if p.postId}<a class="text-xs underline" href="https://x.com/{data.account}/status/{p.postId}" rel="noreferrer" target="_blank">X で見る</a>{/if}
						{#if p.state === "sent"}
							<form method="POST" action="?/remove" class="ml-auto" onsubmit={(e) => { if (!confirm('この投稿を X から消しますか？')) e.preventDefault(); }}>
								<input type="hidden" name="day" value={p.day} />
								<input type="hidden" name="seq" value={p.seq} />
								<button type="submit" class="text-xs text-muted hover:text-accent-ink">X から消す</button>
							</form>
						{:else if p.state === "sending"}
							<form method="POST" action="?/settle" class="ml-auto">
								<input type="hidden" name="day" value={p.day} />
								<input type="hidden" name="seq" value={p.seq} />
								<button type="submit" class="btn text-xs">X に出ていなかった</button>
							</form>
						{/if}
					</div>
				</li>
			{/each}
		</ul>
	{:else}
		<Empty title="まだありません。" />
	{/if}
</section>
