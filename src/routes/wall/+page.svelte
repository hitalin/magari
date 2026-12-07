<script lang="ts">
import {
	areaFilter,
	emptyTitle,
	inArea,
	inQuery,
} from "#lib/area-filter.svelte.ts";
import Empty from "#lib/components/Empty.svelte";
import EventViews from "#lib/components/EventViews.svelte";
import FlyerWall from "#lib/components/FlyerWall.svelte";
import { eventText } from "#lib/search.ts";
import type { PageProps } from "./$types";

let { data }: PageProps = $props();
const area = $derived(areaFilter.value);
const events = $derived(inQuery(inArea(data.events), eventText));
</script>

<svelte:head>
	<title>フライヤー | ◱</title>
	<meta name="description" content="これからの間のフライヤーを貼った壁。" />
</svelte:head>

<EventViews />
<section class="pt-4">
	<!-- 見出しは上の切り替え（EventViews）の「フライヤー」が兼ねる。読み上げにだけ残す -->
	<h1 class="sr-only">フライヤー</h1>
	{#if events.length === 0}
		<Empty title={emptyTitle(area.length ? `${area.join('・')}では、まだ誰もくねくねしていません。` : 'まだ誰もくねくねしていません。')} />
	{:else}
		<FlyerWall {events} />
	{/if}
</section>
