<script lang="ts">
import type { PageProps } from "./$types";

let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>{data.title} の界隈 | ◱</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<section class="mt-6 max-w-md">
	<p class="label"><a href="/e/{data.id}" class="hover:text-accent-ink">‹ {data.title}</a></p>
	<h1 class="mt-2 text-2xl">界隈</h1>
	<p class="mt-3 text-sm text-muted">
		同じ名前であちこちで開かれる会を、団体のページにまとめて並べられます。入れるのは 1 つまでです。{#if data.repeats}繰り返しの会は、どの回もまとめて変わります。{/if}
	</p>
	{#if data.group}<p class="mt-3 text-sm">いまは <a href="/@{data.group.handle}" class="underline underline-offset-2 hover:text-accent-ink">{data.group.name}</a> に入っています。</p>{/if}

	<form method="POST" class="mt-8 space-y-4 border-t border-line pt-6">
		{#if form?.error}<p class="rounded-sm bg-accent-soft px-4 py-2 text-sm text-accent-ink" role="alert">{form.error}</p>{/if}
		{#if data.canJoin}
			<label class="block text-sm">
				<span class="text-muted">入る団体の @ID（空にして保存すると抜けます）</span>
				<input name="group" value={form?.group ?? (data.group ? `@${data.group.handle}` : '')} class="input mt-1" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="@example" />
			</label>
			<button type="submit" class="btn btn-primary">保存</button>
		{:else}
			<!-- 団体の管理者: 入ってきた会を外すだけ -->
			<button type="submit" class="btn">この会を団体から外す</button>
		{/if}
	</form>
</section>
