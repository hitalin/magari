<script lang="ts">
import { inArea, inQuery, inWish } from "#lib/area-filter.svelte.ts";
import { monthKey, shiftDay, shiftMonth, weekLabel } from "#lib/calendar.ts";
import DayList from "#lib/components/DayList.svelte";
import Empty from "#lib/components/Empty.svelte";
import EventViews from "#lib/components/EventViews.svelte";
import MonthGrid from "#lib/components/MonthGrid.svelte";
import { dayKey, eventDays } from "#lib/date.ts";
import { eventText } from "#lib/search.ts";
import { tagHref } from "#lib/tags.ts";
import { page } from "$app/state";
import type { PageProps } from "./$types";

let { data }: PageProps = $props();
const events = $derived(inWish(inQuery(inArea(data.events), eventText)));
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
// 前後の週（月）と、週・月の切り替えの行き先。週は開いている月の 1 日の週へ（今月なら今週へ）、月は開いている週の月へ
const mk = (m: { year: number; month: number }) => monthKey(m.year, m.month);
const prev = $derived(
	data.week
		? shiftDay(data.week[0], -7)
		: mk(shiftMonth(data.year, data.month, -1)),
);
const next = $derived(
	data.week
		? shiftDay(data.week[0], 7)
		: mk(shiftMonth(data.year, data.month, 1)),
);
const weekHref = $derived(
	dayKey(new Date()).startsWith(ym) ? "/calendar" : `/calendar/${ym}-01`,
);
</script>

<svelte:head>
	<title>{data.week ? weekLabel(data.week) : `${data.year}年${data.month}月`} | イベントカレンダー◱</title>
</svelte:head>

<!-- 題は切り替えの「カレンダー」が兼ねる。読み上げには残す -->
<h1 class="sr-only">{data.week ? weekLabel(data.week) : `${data.year}年${data.month}月`}のカレンダー</h1>
<EventViews>
	<nav class="flex items-center gap-2 text-sm" aria-label="{span}の移動">
		<span class="views mr-2">
			<a href={tagHref(data.week ? page.url.pathname : weekHref, data.group)} aria-current={data.week ? 'page' : undefined}>週</a>
			<a href={tagHref(`/calendar/${ym}`, data.group)} aria-current={data.week ? undefined : 'page'}>月</a>
		</span>
		<a href={tagHref(`/calendar/${prev}`, data.group)} class="btn btn-sm" aria-label="前の{span}">‹</a>
		<a href={tagHref(data.week ? '/calendar' : '/calendar/month', data.group)} class="btn btn-sm">今日</a>
		<a href={tagHref(`/calendar/${next}`, data.group)} class="btn btn-sm" aria-label="次の{span}">›</a>
	</nav>
</EventViews>
<MonthGrid year={data.year} month={data.month} grid={data.grid} week={!!data.week} {events} {anchorDays} />

<section class="mt-10 sm:hidden">
	<h2 class="section-sub">この{span}の間</h2>
	{#if monthEvents.length === 0}
		<div class="mt-6"><Empty title="この{span}の間はまだありません。" hint="前後の{span}を見てみてください。" /></div>
	{/if}
	<div class="mt-6">
		<DayList events={monthEvents} {from} {to} />
	</div>
</section>
