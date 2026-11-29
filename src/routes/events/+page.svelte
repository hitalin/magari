<script lang="ts">
import {
	areaFilter,
	emptyTitle,
	inArea,
	inQuery,
} from "#lib/area-filter.svelte.ts";
import DayList from "#lib/components/DayList.svelte";
import Empty from "#lib/components/Empty.svelte";
import EventRow from "#lib/components/EventRow.svelte";
import EventViews from "#lib/components/EventViews.svelte";
import { eventText } from "#lib/search.ts";
import type { PageProps } from "./$types";

let { data }: PageProps = $props();
const area = $derived(areaFilter.value);
const weekEvents = $derived(inQuery(inArea(data.events), eventText));
// 始まった会は「これから」から外れるので、いま開いているものを日付の並びの先頭に置く
const openEvents = $derived(inQuery(inArea(data.open), eventText));
</script>

<svelte:head>
	<title>これからの間 | ◱</title>
	<meta name="description" content="これから 7 日のあいだに開く間。間借り店舗・日替わり店長・ライブ・自助会・オフ会を一箇所で。" />
</svelte:head>

<EventViews />
<div class="section-head">
	<h1 class="section-title">これから7日の間</h1>
</div>

{#if weekEvents.length === 0 && openEvents.length === 0}
	<Empty title={emptyTitle(area.length ? `${area.join('・')}では、この7日はまだ誰もくねくねしていません。` : 'まだ誰もくねくねしていません。')} hint="エリアを変えるか、カレンダーで先を見てみてください。" />
{/if}
{#if openEvents.length}
	<section class="mb-10">
		<h3 class="day-rule mb-3">いま開いている</h3>
		<div class="rule-list times">
			{#each openEvents as event (event.id)}
				<EventRow {event} />
			{/each}
		</div>
	</section>
{/if}
<DayList events={weekEvents} />
<!-- 7 日ぶんで行き止まりにしない。その先はカレンダーで -->
{#if weekEvents.length}
	<p class="mt-2 text-sm text-muted">ここまでが 7 日ぶん。<a href="/calendar" class="more">この先はカレンダーで ›</a></p>
{/if}
