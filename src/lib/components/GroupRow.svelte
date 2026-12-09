<script lang="ts">
import ActorFace from "#lib/components/ActorFace.svelte";
import { dayKey } from "#lib/date.ts";
import type { ActorRef, EventSummary } from "#lib/types.ts";

// day: このまとめが並んでいる日（複数日にまたがる会は、始まりの日とは限らない）
let {
	actor,
	events,
	day = dayKey(events[0].startsAt),
}: { actor: ActorRef; events: EventSummary[]; day?: string } = $props();
const preview = $derived(events.slice(0, 3).map((e) => e.title));
</script>

<a href="/@{actor.handle}?tab=timeline#d-{day}" class="row group">
	<span class="relative block min-h-9 min-w-0 pl-12">
		<ActorFace {actor} />
		<span class="flex flex-wrap items-baseline gap-x-1.5 text-sm leading-snug text-muted">
			<span class="min-w-0 font-bold text-text group-hover:text-accent-ink">{actor.name}</span>
			<span class="truncate text-dim">@{actor.handle}</span>
			<span class="whitespace-nowrap"><span class="mr-1.5 text-dim" aria-hidden="true">·</span>まとめ {events.length} 件</span>
		</span>
		<span class="mt-0.5 block truncate text-sm text-muted">{preview.join('、')}{events.length > 3 ? '、…' : ''}</span>
	</span>
</a>
