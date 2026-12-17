<script lang="ts">
import Empty from "#lib/components/Empty.svelte";
import Field from "#lib/components/Field.svelte";
import type { PageProps } from "./$types";

let { data, form }: PageProps = $props();
const x = $derived(data.x);
const mk = $derived(data.misskey);
const STATE = {
	planned: "送る前",
	sending: "送れたか不明",
	sent: "投稿済み",
	failed: "出していない",
	deleted: "消した",
};
type Post = (typeof data.x.posts)[number];
</script>

<svelte:head>
	<title>きょうの会の投稿 | イベントカレンダー◱</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<!-- これまでの投稿。送り先ごとに同じ形で出す -->
{#snippet posts(channel: "x" | "misskey", list: Post[], link: (id: string) => string)}
	{#if list.length}
		<details class="mt-4">
			<summary class="cursor-pointer text-sm text-muted hover:text-accent-ink">これまでの投稿 {list.length} 本</summary>
			<ul class="mt-4 space-y-2">
				{#each list as p (`${p.day}-${p.seq}`)}
					<li class="panel p-4">
						<p class="label">{p.day} · {p.seq + 1} 本目 · {STATE[p.state]}</p>
						<p class="mt-2 text-sm break-all whitespace-pre-wrap">{p.text}</p>
						<div class="mt-3 flex flex-wrap items-center gap-3">
							{#if p.postId}<a class="text-xs underline" href={link(p.postId)} rel="noreferrer" target="_blank">送り先で見る</a>{/if}
							{#if p.state === "sent"}
								<form method="POST" action="?/remove" class="ml-auto" onsubmit={(e) => { if (!confirm('この投稿を送り先から消しますか？')) e.preventDefault(); }}>
									<input type="hidden" name="channel" value={channel} />
									<input type="hidden" name="day" value={p.day} />
									<input type="hidden" name="seq" value={p.seq} />
									<button type="submit" class="text-xs text-muted hover:text-accent-ink">消す</button>
								</form>
							{:else if p.state === "sending"}
								<form method="POST" action="?/settle" class="ml-auto">
									<input type="hidden" name="channel" value={channel} />
									<input type="hidden" name="day" value={p.day} />
									<input type="hidden" name="seq" value={p.seq} />
									<button type="submit" class="btn text-xs">出ていなかった</button>
								</form>
							{/if}
						</div>
					</li>
				{/each}
			</ul>
		</details>
	{:else}
		<div class="mt-4"><Empty title="まだ投稿していません。" /></div>
	{/if}
{/snippet}

<!-- つないだあとの、送り先に共通の操作 -->
{#snippet controls(channel: "x" | "misskey", paused: boolean)}
	<form method="POST" action={paused ? "?/resume" : "?/pause"}>
		<input type="hidden" name="channel" value={channel} />
		<button type="submit" class="btn text-xs">{paused ? "投稿を再開する" : "投稿を止める"}</button>
	</form>
	<form method="POST" action="?/send" onsubmit={(e) => { if (!confirm('きょうの分を、いま投稿しますか？')) e.preventDefault(); }}>
		<input type="hidden" name="channel" value={channel} />
		<button type="submit" class="btn text-xs">いま投稿する</button>
	</form>
	<form method="POST" action="?/reset" onsubmit={(e) => { if (!confirm('きょうの投稿を送り先から全部消して、やり直せるようにしますか？')) e.preventDefault(); }}>
		<input type="hidden" name="channel" value={channel} />
		<button type="submit" class="btn text-xs">きょうの分をやり直す</button>
	</form>
	<form method="POST" action="?/disconnect" class="ml-auto" onsubmit={(e) => { if (!confirm('連携を切りますか？ これまでの投稿は、ここから消せなくなります')) e.preventDefault(); }}>
		<input type="hidden" name="channel" value={channel} />
		<button type="submit" class="text-xs text-muted hover:text-accent-ink">連携を切る</button>
	</form>
{/snippet}

<div class="section-head"><h1 class="section-title">きょうの会の投稿</h1></div>
<p class="mb-6 text-sm text-muted">毎日昼に、その日に始まる会を運営のアカウントで知らせます。止めている間も、掲載をやめた人の会を載せた投稿は消します。</p>

{#if form && "error" in form}<p class="mb-4 notice break-all whitespace-pre-wrap" role="alert">{form.error}</p>{/if}
{#if form && "result" in form}<p class="mb-4 notice whitespace-pre-wrap" role="status">{form.result}</p>{/if}

<section>
	<h2 class="label">X（@{x.account}）· 毎日 11:50</h2>
	<div class="mt-2 panel space-y-4 p-5">
		<p class="text-sm">
			{#if !x.enabled}無効（X_POST_ENABLED が 1 ではありません）
			{:else if !x.connected}つないでいません
			{:else if x.paused}止めています
			{:else}動いています{/if}
			· 残高 {x.balance === null ? "読めません" : `$${x.balance}`}
			· 画像 {x.imagesOff ? "付けない" : "付ける"}
		</p>
		<div class="flex flex-wrap gap-3">
			<!-- X へ移るので、use:enhance は付けない -->
			<form method="POST" action="?/connect">
				<button type="submit" class="btn btn-primary text-xs" disabled={!x.configured}>{x.connected ? "X をつなぎ直す" : "X をつなぐ"}</button>
			</form>
			{#if x.connected}
				<form method="POST" action={x.imagesOff ? "?/imagesOn" : "?/imagesOff"}>
					<button type="submit" class="btn text-xs">{x.imagesOff ? "画像を付ける" : "画像を付けない"}</button>
				</form>
				{@render controls("x", x.paused)}
			{/if}
		</div>
	</div>
	{@render posts("x", x.posts, (id) => `https://x.com/${x.account}/status/${id}`)}
</section>

<section class="mt-12">
	<h2 class="label">Misskey{#if mk.connected}（@{mk.account}@{mk.host}）{/if} · 毎日 11:50</h2>
	<div class="mt-2 panel space-y-4 p-5">
		<p class="text-sm">
			{#if !mk.connected}つないでいません
			{:else if mk.paused}止めています
			{:else}動いています{/if}
		</p>
		{#if mk.connected}
			<div class="flex flex-wrap gap-3">{@render controls("misskey", mk.paused)}</div>
		{:else}
			<form method="POST" action="?/connectMisskey" class="grid gap-4 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
				<Field label="サーバー"><input name="host" required class="input" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="misskey.io" value={mk.host ?? ""} /></Field>
				<Field label="アクセストークン"><input name="token" type="password" required class="input" autocomplete="off" /></Field>
				<button type="submit" class="btn btn-primary">つなぐ</button>
			</form>
			<p class="text-xs text-muted">投稿するアカウントで Misskey にログインし、設定 → API →「アクセストークンの発行」で、「アカウントの情報を見る」「ノートを作成・削除する」にチェックを入れて発行したものを貼ります。アカウントには、先に「Botアカウントである」の印を付けておいてください。</p>
		{/if}
	</div>
	{@render posts("misskey", mk.posts, (id) => `https://${mk.host}/notes/${id}`)}
</section>
