<script lang="ts">
import { wallView } from "#lib/area-filter.svelte.ts";
import { WALL_COLS } from "#lib/saved-filter.ts";

// フライヤーの壁の見せ方（この端末に覚える。area-filter.svelte.ts）。壁のページと、ハコのページのフライヤーで同じものを使う
const { once, uploaded, cols } = $derived(wallView);
</script>

<div class="flex flex-wrap items-center gap-2">
	<button type="button" class="chip {once ? 'chip-tape' : 'chip-plain'}" aria-pressed={once} onclick={() => (wallView.once = !once)}>繰り返しは 1 枚だけ</button>
	<button type="button" class="chip {uploaded ? 'chip-tape' : 'chip-plain'}" aria-pressed={uploaded} onclick={() => (wallView.uploaded = !uploaded)}>自動のビラを貼らない</button>
	<!-- 列の数を選べるのはデスクトップだけ（狭い画面は幅に入るだけ並ぶ） -->
	<div class="ml-3 hidden items-center gap-1.5 md:flex" role="group" aria-label="列の数">
		<span class="text-xs text-muted">列</span>
		{#each WALL_COLS as n (n)}
			<button type="button" class="chip {cols === n ? 'chip-tape' : 'chip-plain'}" aria-pressed={cols === n} onclick={() => (wallView.cols = n)}>{n}</button>
		{/each}
	</div>
</div>
