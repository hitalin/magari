<script lang="ts">
import { onMount } from "svelte";
import EventForm from "#lib/components/EventForm.svelte";
import { readEventForm } from "#lib/event-form.ts";
import { parseFlyerLook } from "#lib/flyer.ts";
import { resumeStash } from "#lib/guest.ts";
import { parseRepeat } from "#lib/repeat.ts";
import { loadStash } from "#lib/stash.ts";
import type { PageProps } from "./$types";

let { data, form }: PageProps = $props();

const text = (stash: FormData, k: string) => {
	const v = stash.get(k);
	return typeof v === "string" ? v : null;
};
const flyerOf = (stash: FormData) => {
	const f = stash.get("flyer");
	return f instanceof File ? f : null;
};
// ログインの前に書いた中身を、フォームの初期値に戻す
const restore = (stash: FormData) => ({
	values: readEventForm((k) => text(stash, k)),
	look: parseFlyerLook(text(stash, "flyerVariant"), text(stash, "flyerColor")),
	repeat: parseRepeat(text(stash, "repeat")),
	repeatUntil: text(stash, "repeatUntil") ?? "",
	first: {
		handle: text(stash, "pageHandle") ?? "",
		name: text(stash, "pageName") ?? "",
	},
});

// svelte-ignore state_referenced_locally -- 戻ってきた直後だけ。送り終えたら、いつもの画面
let resuming = $state(data.resume);
// ログインをやめて戻ってきた人の書きかけ
let kept = $state<ReturnType<typeof restore> | null>(null);
let file = $state<File | null>(null);

onMount(async () => {
	if (data.resume) {
		// ログインから戻った。書いておいた中身を、そのまま送る
		const sent = await resumeStash("/new", "?/save");
		// 通らなかったら、エラーと打った中身（form）でフォームを出す。選んでいた画像も戻す
		if (sent && !sent.done) file = flyerOf(sent.form);
		if (!sent?.done) resuming = false;
	} else if (data.guest) {
		const stash = await loadStash("/new");
		if (stash) {
			file = flyerOf(stash);
			kept = restore(stash);
		}
	}
});
</script>

<svelte:head><title>まがりする | イベントカレンダー◱</title></svelte:head>

<section>
	<h1 class="sr-only">まがりする</h1>
	{#if resuming}
		<p class="mt-10 text-sm text-muted" role="status">開けています…</p>
	{:else}
		{#key kept}
			<EventForm values={form?.values ?? kept?.values ?? data.values} error={form?.error} flyerId={data.id} look={form?.look ?? kept?.look ?? data.look} repeat={form?.repeat ?? kept?.repeat ?? null} repeatUntil={form?.repeatUntil ?? kept?.repeatUntil ?? ''} host={data.host} rooms={data.rooms} spaces={data.spaces} proxySpaces={data.proxySpaces} first={form?.first ?? kept?.first ?? data.first} guest={data.guest} {file} />
		{/key}
	{/if}
</section>
