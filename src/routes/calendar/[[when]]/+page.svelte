<script lang="ts">
import { inArea, inQuery } from "#lib/area-filter.svelte.ts";
import { monthKey, weekLabel } from "#lib/calendar.ts";
import DayList from "#lib/components/DayList.svelte";
import Empty from "#lib/components/Empty.svelte";
import EventViews from "#lib/components/EventViews.svelte";
import MonthGrid from "#lib/components/MonthGrid.svelte";
import { eventDays } from "#lib/date.ts";
import { eventText } from "#lib/search.ts";
import type { PageProps } from "./$types";

let { data }: PageProps = $props();
const events = $derived(inQuery(inArea(data.events), eventText));
// スマホではグリッドの題が読めないので、この月（週）の間を下に並べる
const ym = $derived(monthKey(data.year, data.month));
const from = $derived(data.week ? data.week[0] : `${ym}-01`);
const to = $derived(data.week ? data.week[6] : `${ym}-31`);
const shown = (d: string) => d >= from && d <= to;
const monthEvents = $derived(events.filter((e) => eventDays(e).some(shown)));
const anchorDays = $derived(
	new Set(monthEvents.flatMap(eventDays).filter(shown)),
);
const span = $derived(data.week ? "週" : "月");
</script>

<svelte:head>
	<title>{data.week ? weekLabel(data.week) : `${data.year}年${data.month}月`} | ◱</title>
</svelte:head>

<EventViews />
<MonthGrid year={data.year} month={data.month} grid={data.grid} week={!!data.week} {events} {anchorDays} />

<section class="mt-10 sm:hidden">
	<h2 class="section-title text-[1.2rem]">この{span}の間</h2>
	{#if monthEvents.length === 0}
		<div class="mt-6"><Empty title="この{span}の間はまだありません。" hint="前後の{span}を見てみてください。" /></div>
	{/if}
	<div class="mt-6">
		<DayList events={monthEvents} {from} {to} />
	</div>
</section>
