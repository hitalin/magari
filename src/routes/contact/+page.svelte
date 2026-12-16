<script lang="ts">
import Field from "#lib/components/Field.svelte";
import { REPORT_KIND_LABEL, REPORT_KINDS } from "#lib/report-form.ts";
import type { PageProps } from "./$types";

let { data, form }: PageProps = $props();
</script>

<svelte:head><title>掲載の取り下げ・連絡 | イベントカレンダー◱</title></svelte:head>

<section class="mt-6 max-w-xl">
	<p class="label">運営への連絡</p>
	<h1 class="mt-2 text-2xl">掲載の取り下げ・ページの引き取り</h1>
	<p class="mt-3 text-sm text-muted">
		掲載の取り下げ、ページの引き取り、そのほかの連絡を受け付けます。ログインは要りません。
		取り下げの申し出があった掲載は、まず非表示にしてから確かめます。取り下げたページの ID は、以後だれも使えません（<a href="/policy" class="underline underline-offset-2 hover:text-accent-ink">掲載と削除の方針</a>）。
		なぜ載っているかは、<a href="/owners" class="underline underline-offset-2 hover:text-accent-ink">お店・団体の方へ</a>と<a href="/eventers" class="underline underline-offset-2 hover:text-accent-ink">会を開く方へ</a>に書いています。
	</p>

	<!-- 本人と確かめられる店と主催は、連絡を待たずに自分で止められる。先にそちらへ案内する -->
	<div class="panel mt-6 p-5 text-sm">
		<p>取り下げは、ログインすれば自分でできます。運営の返事を待たずに、その場で止まります。</p>
		<ul class="mt-2 list-disc space-y-1 pl-5">
			{#if data.takedown !== ''}<li><strong>お店・団体の方</strong>: {#if data.takedown}<a href={data.takedown} class="underline underline-offset-2 hover:text-accent-ink" rel="nofollow">このページを非公開にする・取り下げる</a>{:else}店のページの「取り下げ」から{/if}（店の X か Misskey のアカウントで）</li>{/if}
			<li><strong>会を開く方</strong>: <a href="/takedown" class="underline underline-offset-2 hover:text-accent-ink" rel="nofollow">自分の会を載せない</a>（会に書かれている X のアカウントで）</li>
		</ul>
		<p class="mt-2 text-muted">そのアカウントでログインできないときや、ほかの立場の方は、下のフォームから連絡してください。</p>
	</div>

	{#if form?.sent}
		<p class="panel mt-8 p-6">送信しました。内容を確認して、いただいた返信先にお返事します。</p>
		<!-- 送ったあとの行き先。どのページのことで来たかが分かっていれば、そこへ戻す -->
		<p class="mt-4 text-sm">{#if /^(@[A-Za-z0-9_]+|\/e\/[A-Za-z0-9_-]+)$/.test(data.about)}<a href={data.about.startsWith('@') ? `/${data.about}` : data.about} class="more">元のページへ戻る ›</a>{:else}<a href="/" class="more">トップへ戻る ›</a>{/if}</p>
	{:else}
		<form method="POST" class="mt-8 space-y-5 border-t border-line pt-6">
			{#if form?.error}<p class="notice" role="alert">{form.error}</p>{/if}
			<Field label="種別">
				<select name="kind" class="input">
					{#each REPORT_KINDS as k (k)}
						<option value={k} selected={(form?.values?.kind ?? data.kind) === k}>{REPORT_KIND_LABEL[k]}</option>
					{/each}
				</select>
			</Field>
			<Field label="対象のページや会" hint="任意。@ID かページの URL">
				<input name="about" value={form?.values?.about ?? data.about} maxlength="200" class="input" placeholder="@example または https://magari.cc/e/…" />
			</Field>
			<div class="grid gap-4 sm:grid-cols-2">
				<Field label="お名前"><input name="name" value={form?.values?.name ?? ''} required maxlength="50" class="input" /></Field>
				<Field label="返信先" hint="X か Misskey の ID（@name、@name@server）。メールでも可"><input name="contact" value={form?.values?.contact ?? ''} required maxlength="200" class="input" autocapitalize="off" placeholder="@example" /></Field>
			</div>
			<Field label="内容" hint="運営者ご本人と分かる情報（公式サイトや X のアカウントなど）があると早く対応できます">
				<textarea name="body" rows="6" required class="input">{form?.values?.body ?? ''}</textarea>
			</Field>
			<div class="absolute -left-[9999px]" aria-hidden="true">
				<label>ウェブサイト（入力しないでください）<input name="website" tabindex="-1" autocomplete="off" /></label>
			</div>
			<button type="submit" class="btn btn-primary">送信する</button>
		</form>
	{/if}
</section>
