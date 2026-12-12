<script lang="ts">
import EventForm from "#lib/components/EventForm.svelte";
import type { PageProps } from "./$types";

let { data, form }: PageProps = $props();
</script>

<svelte:head><title>まがりする | ◱</title></svelte:head>

<section>
	<EventForm values={form?.values ?? data.values} error={form?.error} flyerId={data.id} look={form?.look ?? data.look} repeat={form?.repeat ?? null} repeatUntil={form?.repeatUntil ?? ''} host={data.host} rooms={data.rooms} spaces={data.spaces} proxySpaces={data.proxySpaces} first={form?.first ?? data.first} />
</section>
