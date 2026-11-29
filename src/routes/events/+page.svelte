<script lang="ts">
import { tick } from "svelte";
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
import { weekBack } from "#lib/date.ts";
import { eventText } from "#lib/search.ts";
import type { EventSummary } from "#lib/types.ts";
import type { PageProps } from "./$types";

let { data }: PageProps = $props();
const area = $derived(areaFilter.value);
const weekEvents = $derived(inQuery(inArea(data.events), eventText));
// 始まった会は「これから」から外れるので、いま開いているものを日付の並びの先頭に置く
const openEvents = $derived(inQuery(inArea(data.open), eventText));

// これまでの間。押すたびに 7 日ぶんずつ、上へさかのぼって足す
let past = $state<EventSummary[]>([]);
let weeks = $state(0);
// 「これから」の見出し。これまでの間は、この上に足していく
let head: HTMLElement;
let pastState = $state<"idle" | "loading" | "end" | "error">("idle");
const pastEvents = $derived.by(() => {
	// いま開いている会は下の「いま開いている」に出ているので、こちらには重ねない
	const open = new Set(data.open.map((e) => e.id));
	return inQuery(inArea(past.filter((e) => !open.has(e.id))), eventText);
});
async function loadPast() {
	pastState = "loading";
	const now = new Date();
	const { from, to } = weekBack(weeks, now);
	const res = await fetch(
		`/api/events?${new URLSearchParams({ from: from.toISOString(), to: to.toISOString() })}`,
	).catch(() => null);
	if (!res?.ok) {
		pastState = "error";
		return;
	}
	// 最初の回は次の正時まで取っているので、まだ始まっていない会（下に出ている）を落とす
	const got = ((await res.json()) as EventSummary[]).filter(
		(e) => new Date(e.startsAt) < now,
	);
	const top = head.getBoundingClientRect().top;
	past = [...got, ...past];
	weeks += 1;
	// 7 日ぶん何も無ければ、記録の始まりまで来たものとする
	pastState = got.length ? "idle" : "end";
	// 足したぶんだけ送って、見ていた所を動かさない。新しいほう（きのう）がすぐ上に来て、上へ送るほど昔になる
	await tick();
	scrollBy(0, head.getBoundingClientRect().top - top);
}
</script>

<svelte:head>
	<title>これからの間 | ◱</title>
	<meta name="description" content="これから 7 日のあいだに開く間。間借り店舗・日替わり店長・ライブ・自助会・オフ会を一箇所で。" />
</svelte:head>

<EventViews />
<!-- 記録の入口。古いほうが上に来るので、続きを足すボタンは並びの上に置く -->
{#if weeks > 0}
	<div class="section-head">
		<h2 class="section-title">これまでの間</h2>
	</div>
{/if}
<p class="mb-8 text-sm text-muted">
	{#if pastState === 'end'}
		ここより前の記録はありません。
	{:else}
		<button type="button" class="more" disabled={pastState === 'loading'} onclick={loadPast}>
			{weeks > 0 ? '‹ さらに前の 7 日' : '‹ これまでの間を見る'}
		</button>
		{#if pastState === 'error'}<span class="ml-3">取得できませんでした。</span>{/if}
	{/if}
</p>
<DayList events={pastEvents} />
<div class="section-head" bind:this={head}>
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
