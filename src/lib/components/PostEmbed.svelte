<script lang="ts">
import type { Snippet } from "svelte";
import type { PostEmbed } from "#lib/post-embed.ts";

// children: 埋め込みの下に添える但し書き。埋め込みが出たときだけ出す
let { embed, children }: { embed: PostEmbed; children?: Snippet } = $props();

let frame = $state<HTMLIFrameElement>();
// 聞く用意ができてから iframe を出す（先に出すと、中からの最初の知らせを聞き逃す）
let listening = $state(false);
// 中のページが知らせてきた高さ。知らせが来るまでは出さない
// （埋め込みに対応していない Misskey サーバーでは、エラーのページを見せずに済む）
let height = $state(0);

$effect(() => {
	const onMessage = (e: MessageEvent) => {
		if (!frame || e.source !== frame.contentWindow) return;
		const data = e.data;
		if (!data || typeof data !== "object") return;
		let h: unknown;
		if (embed.kind === "x") {
			h = data["twttr.embed"]?.params?.[0]?.height;
		} else if (data.type === "misskey:embed:ready") {
			// Misskey の embed.js と同じ返事。サーバーのスクリプトは読み込まない
			frame.contentWindow?.postMessage(
				{
					type: "misskey:embedParent:registerIframeId",
					payload: { iframeId: "magari" },
				},
				"*",
			);
		} else if (data.type === "misskey:embed:changeHeight") {
			h = data.payload?.height;
		}
		if (typeof h === "number" && h > 0 && h < 5000) height = Math.ceil(h);
	};
	window.addEventListener("message", onMessage);
	listening = true;
	return () => window.removeEventListener("message", onMessage);
});
</script>

{#if listening}
	<iframe
		bind:this={frame}
		src={embed.src}
		title={embed.kind === 'x' ? '主催の告知（X のポスト）' : '主催の告知（Misskey のノート）'}
		sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
		referrerpolicy="no-referrer"
		class="block w-full max-w-[550px] rounded-xl border-0"
		class:mt-8={height > 0}
		style:height="{height}px"
		style:color-scheme="dark"
	></iframe>
	{#if height > 0}{@render children?.()}{/if}
{/if}
