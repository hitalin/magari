<script lang="ts">
// ログインしていない人の「開ける」「作る」。書いた中身を端末に持っておき（stash.ts）、
// ログインから戻ったところで、そのまま送る（guest.ts）。ログインの画面は挟まない。
// フォームの中に置くので、Misskey の欄は nested（form を入れ子にしない）
import { authClient } from "#lib/auth-client.ts";
import MisskeyForm from "#lib/components/MisskeyForm.svelte";
import { resumeUrl } from "#lib/resume.ts";
import { SNS_ICON } from "#lib/sns.ts";
import { saveStash } from "#lib/stash.ts";

let {
	form,
	key,
	verb,
	xEnabled,
}: {
	form: HTMLFormElement | undefined;
	// フォームのページのパス（/new、/spaces/new）
	key: string;
	// 「開ける」「作る」
	verb: string;
	xEnabled: boolean;
} = $props();
let busy = $state(false);
let error = $state<string | null>(null);

// 足りない欄があれば、ログインへ進む前にその場で知らせる
async function keep(): Promise<boolean> {
	error = null;
	if (!form?.reportValidity()) return false;
	try {
		await saveStash(key, new FormData(form));
		return true;
	} catch {
		error =
			"このブラウザでは、書いた内容を持ち越せません。先にログインしてから、書いてください。";
		return false;
	}
}
async function x() {
	if (!(await keep())) return;
	busy = true;
	await authClient.signIn.social({
		provider: "twitter",
		callbackURL: resumeUrl(key),
		// X の許可画面でやめたら、書いていた画面へ戻す
		errorCallbackURL: location.pathname + location.search,
	});
}
async function passkey() {
	if (!(await keep())) return;
	busy = true;
	const res = await authClient.signIn.passkey();
	if (res?.error) {
		busy = false;
		error =
			"パスキーでのログインに失敗しました。まだ作っていなければ、X か Misskey で入ってから作ってください。";
		return;
	}
	location.assign(resumeUrl(key));
}
</script>

<!-- 許可画面から「戻る」で帰ってきたときに、押せないままにしない -->
<svelte:window onpageshow={() => (busy = false)} />

<div class="space-y-4 pt-2">
	{#if xEnabled}
		<button type="button" class="btn btn-primary" onclick={x} disabled={busy} aria-label="X でログインして{verb}"><svg viewBox="0 0 24 24" class="h-4 w-4 shrink-0" fill="currentColor" aria-hidden="true"><path d={SNS_ICON.x} /></svg>で{verb}</button>
	{/if}
	<details open={!xEnabled}>
		<summary class="cursor-pointer text-sm text-muted hover:text-accent-ink">Misskey・パスキーで{verb}</summary>
		<div class="mt-3 max-w-md space-y-4">
			<MisskeyForm callbackURL={resumeUrl(key)} action={verb} disabled={busy} nested before={keep} />
			<button type="button" class="btn" onclick={passkey} disabled={busy}>パスキーで{verb}</button>
		</div>
	</details>
	{#if error}<p class="notice" role="alert">{error}</p>{/if}
	<p class="text-xs text-dim">ログインすると、書いた内容でそのまま{verb}ところまで進みます。メールアドレスは使いません。はじめての方は、始めると<a href="/terms" class="underline underline-offset-2 hover:text-accent-ink">利用規約</a>と<a href="/privacy" class="underline underline-offset-2 hover:text-accent-ink">プライバシーポリシー</a>に同意したことになります。</p>
</div>
