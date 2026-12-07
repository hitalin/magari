<script lang="ts">
import {
	areaFilter,
	emptyTitle,
	inArea,
	inQuery,
	wallView,
} from "#lib/area-filter.svelte.ts";
import Empty from "#lib/components/Empty.svelte";
import EventViews from "#lib/components/EventViews.svelte";
import FlyerWall from "#lib/components/FlyerWall.svelte";
import { firstOfRepeats } from "#lib/group.ts";
import { WALL_COLS } from "#lib/saved-filter.ts";
import { eventText } from "#lib/search.ts";
import type { PageProps } from "./$types";

let { data }: PageProps = $props();
const area = $derived(areaFilter.value);

// 壁の見せ方（この端末に覚える。area-filter.svelte.ts）
const { once, uploaded, cols } = $derived(wallView);

const filtered = $derived(
	inQuery(inArea(data.events), eventText).filter(
		(e) => !uploaded || e.flyerUrl,
	),
);
const events = $derived(once ? firstOfRepeats(filtered) : filtered);
</script>

<svelte:head>
	<title>フライヤー | ◱</title>
	<meta name="description" content="これからの間のフライヤーを貼った壁。" />
</svelte:head>

<EventViews>
<div class="flex flex-wrap items-center gap-2">
	<button type="button" class="chip {once ? 'chip-tape' : 'chip-plain'}" aria-pressed={once} onclick={() => (wallView.once = !once)}>繰り返しは 1 枚だけ</button>
	<button type="button" class="chip {uploaded ? 'chip-tape' : 'chip-plain'}" aria-pressed={uploaded} onclick={() => (wallView.uploaded = !uploaded)}>自動のビラを貼らない</button>
	<!-- 列の数を選べるのはデスクトップだけ（狭い画面は幅に入るだけ並ぶ） -->
	<div class="ml-3 hidden items-center gap-1.5 md:flex" role="group" aria-label="列の数">
		<span class="text-xs text-muted">列</span>
		{#each WALL_COLS as n (n)}
			<button type="button" class="chip {cols === n ? 'chip-tape' : 'chip-plain'}" aria-pressed={cols === n} onclick={() => (wallView.cols = n)}>{n}</button>
		{/each}
	</div>
</div>
</EventViews>
<section class="pt-4">
	<!-- 見出しは上の切り替え（EventViews）の「フライヤー」が兼ねる。読み上げにだけ残す -->
	<h1 class="sr-only">フライヤー</h1>
	{#if events.length === 0}
		<Empty title={emptyTitle(uploaded ? '画像のフライヤーを上げた間は、まだありません。' : area.length ? `${area.join('・')}では、まだ誰もくねくねしていません。` : 'まだ誰もくねくねしていません。')} />
	{:else}
		<!-- まとめのビラも自動のビラなので、画像だけのときは畳まない -->
		<FlyerWall {events} columns={cols} collapse={!uploaded} />
	{/if}
</section>
