<script lang="ts">
import FloorPlan from "#lib/components/FloorPlan.svelte";
import { PLAN, parsePlan } from "#lib/floor-plan.ts";

// 間取りを記法で書く欄。書いたそばから、下に見取り図を出す
let { value }: { value: string } = $props();
// svelte-ignore state_referenced_locally -- 初期値だけ props から取り、以後は利用者の入力で変える
let text = $state(value);
const plan = $derived(parsePlan(text));
const EXAMPLE =
	"カウンター カウンター 厨房\nカウンター カウンター 個室\n入口 入口 個室";
</script>

<div>
	<label class="block">
		<span class="label">間取り</span>
		<textarea name="floorPlan" bind:value={text} rows="6" maxlength={PLAN.textMax} class="input mt-1 font-mono text-sm leading-relaxed" spellcheck="false" autocapitalize="off" placeholder={EXAMPLE}></textarea>
	</label>
	<p class="mt-1 text-xs text-dim">区画の名前を、空白で区切って升目のように並べます（例は欄の中）。</p>
	<details class="mt-1 text-xs text-dim">
		<summary class="cursor-pointer hover:text-accent-ink">くわしい書き方</summary>
		<p class="mt-2">
		ハコの中を升目に見立てて、区画の名前を空白で区切って並べます。同じ名前の、縦か横につながった升が 1 つの区画になり（L 字でもかまいません）、広い区画は名前を多く並べます。何も無い升は「.」。
		長い名前は記号で書いて、下に「A = カウンター」と名前を付けてもかまいません。
		升の名前の後ろに 1 字付けると、その升に家具を描きます（「A○ A□ A○」）。「○」は椅子（席）、「□」は机、「●」は長椅子（ソファ）、「◎」は長椅子のうち 1 人ぶんの席、「■」はカウンター。長椅子とカウンターは、隣り合う升がつながります。○ と ◎ の数が席数になります。
		間を開ける人が区画を選べ、同じ時間に別の区画で別の間を開けられます。区画の名前を変えても、開けてある間は前の名前のままです。
	</p>
	</details>
	{#if !plan.ok}
		<p class="mt-3 rounded-sm bg-accent-soft px-4 py-2 text-sm text-accent-ink" role="status">{plan.error}</p>
	{:else if plan.rooms.length}
		<div class="mt-4"><FloorPlan rooms={plan.rooms} /></div>
	{:else}
		<button type="button" class="btn mt-3 text-sm" onclick={() => (text = EXAMPLE)}>例を入れてみる</button>
	{/if}
</div>
