<script lang="ts">
import type { Snippet } from "svelte";
import { COLOR_NAMES, COLORS, type Tool } from "#lib/graffiti.ts";
import { TOOLS } from "#lib/graffiti-draw.ts";

// 道具箱。上から道具・色・太さ、いちばん下に一言（お絵描きアプリの並び）。地面の落書きと、フライヤーのおえかきで使う
let {
	tool = $bindable(),
	color = $bindable(),
	size = $bindable(),
	grip,
	children,
}: {
	tool: Tool;
	color: number;
	size: number;
	// いちばん上に置く、つまんで動かす所
	grip?: Snippet;
	children?: Snippet;
} = $props();
</script>

<div class="tools" role="toolbar" aria-label="落書きの道具">
	{@render grip?.()}
	<div class="tool-row" role="group" aria-label="道具">
		{#each TOOLS as [t, label, icon] (t)}
			<button type="button" class:on={tool === t} aria-pressed={tool === t} aria-label={label} title={label} onclick={() => (tool = t)}>
				<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={icon} /></svg>
			</button>
		{/each}
	</div>
	<div class="color-row" class:off={tool === 'eraser'}>
		<span class="now" style="background: {COLORS[color]}" aria-hidden="true"></span>
		<div class="colors" role="group" aria-label="色">
			{#each COLORS as c, i (c)}
				<button type="button" class:on={color === i} style="background: {c}" aria-pressed={color === i} aria-label={COLOR_NAMES[i]} title={COLOR_NAMES[i]} onclick={() => (color = i)}></button>
			{/each}
		</div>
	</div>
	<div class="sizes" role="group" aria-label="太さ">
		{#each ['細い', '中くらい', '太い'] as label, i (label)}
			<button type="button" class:on={size === i} aria-pressed={size === i} aria-label={label} title={label} onclick={() => (size = i)}>
				<span style="height: {3 + i * 5}px; background: {tool === 'eraser' ? 'var(--color-dim)' : COLORS[color]}"></span>
			</button>
		{/each}
	</div>
	{@render children?.()}
</div>

<style>
	.tools {
		display: grid;
		width: min(15rem, calc(100vw - 6.25rem));
		border: 1px solid var(--color-line);
		border-radius: var(--radius-md);
		background: var(--color-surface);
	}
	.tools > :global(*) {
		padding: 0.5rem 0.6rem;
	}
	.tools > :global(* + *) {
		border-top: 1px solid var(--color-line);
	}
	.tool-row {
		display: grid;
		grid-template-columns: repeat(6, 1fr);
		gap: 0.25rem;
	}
	.tool-row button {
		display: grid;
		place-items: center;
		aspect-ratio: 1;
		border-radius: 4px;
		color: var(--color-muted);
	}
	.tool-row button:hover {
		background: var(--color-surface-2);
		color: var(--color-text);
	}
	.tool-row button.on {
		background: var(--color-accent);
		color: var(--color-ink);
	}
	.tool-row svg {
		width: 1.35rem;
		height: 1.35rem;
	}
	.color-row {
		display: flex;
		align-items: center;
		gap: 0.6rem;
	}
	.color-row.off {
		opacity: 0.35;
	}
	/* いまの色 */
	.now {
		flex: none;
		width: 2.6rem;
		height: 2.6rem;
		border: 2px solid var(--color-text);
		border-radius: 4px;
	}
	.colors {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 0.25rem;
		flex: 1;
	}
	.colors button {
		height: 1.2rem;
		border-radius: 2px;
		/* 黒の缶も、道具箱の地から見分けられるように */
		box-shadow: inset 0 0 0 1px var(--color-line);
	}
	.colors button.on {
		outline: 2px solid var(--color-text);
		outline-offset: 1px;
	}
	.sizes {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 0.25rem;
	}
	.sizes button {
		display: grid;
		align-items: center;
		height: 1.9rem;
		padding-inline: 0.5rem;
		border-radius: 4px;
	}
	.sizes button:hover {
		background: var(--color-surface-2);
	}
	.sizes button.on {
		background: var(--color-surface-2);
		outline: 1px solid var(--color-text);
	}
	.sizes span {
		border-radius: 9999px;
	}
	/* 指で押す画面では、道具箱を広げて、色と太さを押しやすい大きさにする */
	@media (pointer: coarse) {
		.tools {
			width: min(17rem, calc(100vw - 6.25rem));
		}
		.colors button {
			height: 1.9rem;
		}
		.sizes button {
			height: 2.5rem;
		}
	}
</style>
