<script lang="ts">
import { onMount } from "svelte";

// このブラウザで通知（Web Push）を受け取る・止める。届け先はサーバーに控える（/api/push）。
// vapidKey はサーバーの公開鍵（base64url）
let { vapidKey }: { vapidKey: string } = $props();

// null は調べている途中
let supported = $state<boolean | null>(null);
let on = $state(false);
let busy = $state(false);
let msg = $state<string | null>(null);

const save = (subscription: PushSubscription) =>
	fetch("/api/push", {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(subscription),
	});

onMount(async () => {
	supported =
		"serviceWorker" in navigator &&
		"PushManager" in window &&
		"Notification" in window;
	if (!supported) return;
	const registration = await navigator.serviceWorker.ready;
	const subscription = await registration.pushManager.getSubscription();
	on = !!subscription;
	// 控えが消えていたり、別の人で入り直していたりしても届くよう、開くたびに控え直す
	if (subscription) await save(subscription);
});

async function enable() {
	busy = true;
	msg = null;
	try {
		if ((await Notification.requestPermission()) !== "granted") {
			msg =
				"通知が許可されていません。ブラウザの設定で、このサイトの通知を許可してください。";
			return;
		}
		const registration = await navigator.serviceWorker.ready;
		const subscription = await registration.pushManager.subscribe({
			userVisibleOnly: true,
			applicationServerKey: Uint8Array.from(
				atob(vapidKey.replaceAll("-", "+").replaceAll("_", "/")),
				(c) => c.charCodeAt(0),
			),
		});
		if (!(await save(subscription)).ok) {
			await subscription.unsubscribe();
			msg = "このブラウザの通知は、まだ扱えません。";
			return;
		}
		on = true;
	} catch {
		msg = "通知を入れられませんでした。もう一度お試しください。";
	} finally {
		busy = false;
	}
}

async function disable() {
	busy = true;
	msg = null;
	try {
		const registration = await navigator.serviceWorker.ready;
		const subscription = await registration.pushManager.getSubscription();
		if (subscription) {
			await fetch("/api/push", {
				method: "DELETE",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ endpoint: subscription.endpoint }),
			});
			await subscription.unsubscribe();
		}
		on = false;
	} catch {
		msg = "止められませんでした。もう一度お試しください。";
	} finally {
		busy = false;
	}
}
</script>

{#if supported === false}
	<p class="text-sm text-muted">このブラウザでは通知を受け取れません。iPhone・iPad は、共有メニューの「ホーム画面に追加」で足したアイコンから開くと受け取れます。</p>
{:else if supported}
	<div class="flex flex-wrap items-center gap-3">
		{#if on}
			<span class="text-sm">このブラウザで受け取っています</span>
			<button type="button" class="btn" disabled={busy} onclick={disable}>止める</button>
		{:else}
			<button type="button" class="btn" disabled={busy} onclick={enable}>このブラウザで通知を受け取る</button>
		{/if}
	</div>
	{#if msg}<p class="mt-2 text-sm text-accent-ink" role="alert">{msg}</p>{/if}
{/if}
