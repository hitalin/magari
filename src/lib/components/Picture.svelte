<script lang="ts">
import { saveSrc, sizeOf, srcsetOf } from "#lib/media.ts";

// R2 の画像（/i/…）は、縮めた AVIF を先に出す。AVIF を読めないブラウザと、外の画像（X のアイコンなど）は元のまま。
// 名前に大きさが入っていれば（上げるときに調べたもの）width / height を書いて、読み込む前から場所を取る
let {
	src,
	alt,
	// 画面に出る幅（CSS の長さ）。どの縮小版を取るかをブラウザが決める
	sizes,
	lazy = false,
	class: className = "",
}: {
	src: string;
	alt: string;
	sizes: string;
	lazy?: boolean;
	class?: string;
} = $props();
// 右クリック（長押し）されたら、AVIF をやめて保存用の画像（JPEG か PNG）に差し替える。
// メニューの「名前を付けて画像を保存」は、そのとき出ている画像を保存するので、メニューが開く前に替えておく
let saving = $state(false);
const srcset = $derived(srcsetOf(src));
const size = $derived(sizeOf(src));
const save = (e: MouseEvent) => {
	if (e.type === "contextmenu" || e.button === 2) saving = true;
};
</script>

{#snippet img()}
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions （操作を足しているのではなく、ブラウザのメニューに渡す画像を替えるだけ） -->
	<img src={saving ? saveSrc(src) : src} {alt} width={size?.width} height={size?.height} loading={lazy ? 'lazy' : undefined} decoding="async" class={className} onmousedown={save} oncontextmenu={save} />
{/snippet}

{#if srcset}
	<!-- picture は箱を作らせず、中の img だけを今までどおりに並べる。
	     source も消しておく（flex や grid の中では幅 0 の 1 個として並び、img の位置をずらす）。消しても画像の選び方は変わらない -->
	<picture class="contents">{#if !saving}<source type="image/avif" {srcset} {sizes} class="hidden" />{/if}{@render img()}</picture>
{:else}
	{@render img()}
{/if}
