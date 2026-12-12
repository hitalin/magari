<script lang="ts">
// はじめての人が、間を開ける（引き取る）その画面で、自分のページの ID と名前も決める。
// 別の画面（/welcome）を挟まないため。欄の名前は ensureActor（me.ts）が読む
import Field from "#lib/components/Field.svelte";

let { handle, name }: { handle: string; name: string } = $props();
</script>

<div class="space-y-4 border-t border-line pt-4">
	<p class="text-sm text-muted">はじめての方へ。<code>/@ID</code> があなたのページになり、開けた間が並びます。</p>
	<div class="grid gap-4 sm:grid-cols-2">
		<Field label="ID" hint="小文字の英数字と _ で 3〜20 文字。あとから変えられません">
			<div class="flex items-center gap-1"><span class="text-muted">@</span><input name="pageHandle" value={handle} required pattern={'[a-z0-9_]{3,20}'} class="input" autocapitalize="off" autocorrect="off" spellcheck="false" /></div>
		</Field>
		<Field label="表示名">
			<input name="pageName" value={name} required maxlength="50" class="input" />
		</Field>
	</div>
	<p class="text-xs text-dim">ログインした X や Misskey のアカウントは、あなたのページの名前の下に出ます。始めると、<a href="/terms" class="underline underline-offset-2 hover:text-accent-ink">利用規約</a>と<a href="/privacy" class="underline underline-offset-2 hover:text-accent-ink">プライバシーポリシー</a>に同意したことになります。</p>
</div>
