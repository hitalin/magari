<script lang="ts">
import type { Snippet } from "svelte";
import { page } from "$app/state";

// children: その見せ方だけのボタン（壁の絞り込みなど）。切り替えと同じ行の右に置く
let { children }: { children?: Snippet } = $props();

// イベントの見せ方の切り替え。一覧・フライヤー・カレンダーは同じイベントの別の見せ方で、それぞれ URL を持つ。
// ナビの「イベント」の現在地（+layout.svelte の EVENT_VIEWS）と揃える
const views = [
	{ href: "/events", label: "タイムライン" },
	{ href: "/wall", label: "フライヤー" },
	{ href: "/calendar", label: "カレンダー" },
];
</script>

<!-- 絞り込み（エリアのチップ）とは別の物なので、形を変える。ひとつの枠に並べ、いまいる所だけ面を一段明るくする -->
<div class="mt-5 mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
<nav class="views" aria-label="見せ方">
	{#each views as v (v.href)}
		{@const active = page.url.pathname.startsWith(v.href)}
		<a href={v.href} aria-current={active ? 'page' : undefined}>{v.label}</a>
	{/each}
</nav>
{@render children?.()}
</div>

<style>
	.views {
		display: flex;
		width: fit-content;
		gap: 2px;
		padding: 3px;
		border: 1px solid var(--color-line);
		border-radius: calc(var(--radius-md) + 3px);
		background: color-mix(in srgb, var(--color-surface) 70%, transparent);
		font-size: 0.8125rem;
		font-weight: 600;
	}
	.views > a {
		padding: 0.3rem 0.9rem;
		border-radius: var(--radius-md);
		color: var(--color-muted);
		transition:
			color 0.15s,
			background-color 0.15s;
	}
	.views > a:hover,
	.views > a[aria-current] {
		color: var(--color-text);
	}
	.views > a[aria-current] {
		background: var(--color-surface-2);
	}
</style>
