<script lang="ts">
import EventForm from "#lib/components/EventForm.svelte";
import Flyer from "#lib/components/Flyer.svelte";
import FlyerDraw from "#lib/components/FlyerDraw.svelte";
import FlyerPicker from "#lib/components/FlyerPicker.svelte";
import WallControl from "#lib/components/WallControl.svelte";
import { flyerStyle } from "#lib/flyer.ts";
import { page } from "$app/state";
import type { PageProps } from "./$types";

let { data, form }: PageProps = $props();
// svelte-ignore state_referenced_locally -- 初期値だけ data から取り、以後は選んだ型と色
let look = $state({ ...data.flyer.look });
const flyer = $derived({
	id: data.id,
	title: data.flyer.title,
	startsAt: data.flyer.startsAt,
	endsAt: data.flyer.endsAt,
	allDay: data.flyer.allDay,
	place: data.flyer.place,
	host: data.hosts[0]?.name ?? null,
	url: `${page.url.origin}/e/${data.id}`,
});
// ハコが載せたほかの人の会は、フライヤーの画像・主催・壁を持たない
const others = $derived(data.postedBySpace);
// 描いた絵は、選んだ画像と同じ口から上げる
let fileInput = $state<HTMLInputElement>();
function drawn(file: File) {
	if (!fileInput?.form) return;
	const files = new DataTransfer();
	files.items.add(file);
	fileInput.files = files.files;
	fileInput.form.requestSubmit();
}
</script>

<svelte:head><title>間を編集 | ◱</title></svelte:head>

<!-- 繰り返しの中の回で、フライヤーやビラの型を替えるとき。見た目は先の回も揃えるのが普通なので、印は最初から付けておく -->
{#snippet following()}
	{#if data.series}
		<label class="mt-3 flex items-start gap-2 text-xs text-muted"><input type="checkbox" name="following" checked class="mt-0.5 accent-accent" /><span>この先の回にも（{data.series}）。外すと、この回だけを替えて、繰り返しから外します</span></label>
	{/if}
{/snippet}

<section class="mt-4">
	<!-- 間のページと同じ 2 列。左にフライヤーとその差し替え、右に中身 -->
	<div class="detail-cols mt-8">
		<div class="detail-flyer">
			<div class="flyer-pin mx-auto w-full max-w-[20rem] md:max-w-none" style="--tilt: {flyerStyle(data.id).tilt / 2}deg">
				<FlyerDraw ondone={drawn}>
					{#if data.flyer.url}
						<img src={data.flyer.url} alt="今のフライヤー" />
					{:else}
						<Flyer {...flyer} {look} />
					{/if}
				</FlyerDraw>
			</div>
			{#if form && 'flyerError' in form}<p class="mt-6 rounded-sm bg-accent-soft px-4 py-2 text-sm text-accent-ink">{form.flyerError}</p>{/if}
			{#if !data.flyer.url}
				<form method="POST" action="?/look" class="mt-8">
					<FlyerPicker bind:look {...flyer} />
					{@render following()}
					<p class="mt-4 text-center"><button type="submit" class="btn px-4 py-1.5 text-sm">このビラにする</button></p>
				</form>
			{/if}
			{#if !others}
			<div class="mt-6">
				<form method="POST" action="?/flyer" enctype="multipart/form-data">
					<div class="flex items-center gap-2">
						<input type="file" name="flyer" accept="image/jpeg,image/png,image/webp" required bind:this={fileInput} class="input min-w-0 flex-1 text-sm" />
						<button type="submit" class="btn shrink-0 px-4 py-1.5 text-sm">{data.flyer.url ? '差し替える' : '上げる'}</button>
					</div>
					{@render following()}
				</form>
				{#if data.flyer.url}
					<form method="POST" action="?/removeFlyer" class="mt-3">
						<button type="submit" class="text-xs text-muted underline underline-offset-2 hover:text-accent-ink">自動のビラに戻す</button>
						{@render following()}
					</form>
				{/if}
			</div>
			{/if}
		</div>
		<div class="min-w-0">
			<!-- 題は下の欄に出ているので繰り返さない。保存せずに戻る道だけ右に置く -->
			<div class="mb-6 flex items-baseline justify-between gap-4">
				<p class="label">間を編集</p>
				<a href="/e/{data.id}" class="text-sm text-muted hover:text-accent-ink">見る ›</a>
			</div>
			{#if data.status === 'cancelled'}
				<p class="mb-6 rounded-sm bg-accent-soft px-4 py-2 text-sm text-accent-ink">中止にした間です。内容を直して保存しても、中止のままです。</p>
			{/if}
			<EventForm proxySpaces={data.operator ? [] : null} values={form?.values ?? data.values} error={form?.error} submitLabel={data.status === 'cancelled' ? '保存する' : '保存して公開'} series={data.series} repeatable={!data.series && data.status !== 'cancelled'} repeat={form && 'repeat' in form ? form.repeat : null} repeatUntil={form && 'repeatUntil' in form ? form.repeatUntil : ''} rooms={data.rooms} />

	{#if data.series}
		<section class="mt-12 border-t border-line pt-6">
			<h2 class="section-title text-[1.25rem]">繰り返し</h2>
			<p class="mt-4 mb-4 text-sm text-muted">{data.series}。終わりの日を決めると、その日の回までで終わり、それより後の回は消えます。空欄にすると、やめるまで続きます。</p>
			{#if form && 'untilError' in form}<p class="mb-4 rounded-sm bg-accent-soft px-4 py-2 text-sm text-accent-ink" role="alert">{form.untilError}</p>{/if}
			{#if form && 'untilSaved' in form}<p class="mb-4 rounded-sm bg-accent-soft px-4 py-2 text-sm text-accent-ink" role="status">{data.seriesUntil ? `${data.seriesUntil} の回までにしました。` : '終わりの日を無くしました。'}</p>{/if}
			<form method="POST" action="?/until" class="flex max-w-md items-center gap-2" onsubmit={(e) => { if (new FormData(e.currentTarget).get('until') && !confirm('終わりの日より後の回は削除されます。よろしいですか？')) e.preventDefault(); }}>
				<input type="date" name="until" value={data.seriesUntil} class="input" aria-label="繰り返しの終わりの日" />
				<button type="submit" class="btn shrink-0">決める</button>
			</form>
		</section>
	{/if}

	{#if !others}
	<section class="mt-12 border-t border-line pt-6">
		<h2 class="section-title text-[1.25rem]">主催</h2>
		<p class="mt-4 mb-4 text-sm text-muted">主催は間のページに並んで出て、全員がこの間を編集できます。ハコや団体を加えると、その管理者も編集できます。</p>
		{#if form && 'hostError' in form}<p class="mb-4 rounded-sm bg-accent-soft px-4 py-2 text-sm text-accent-ink" role="alert">{form.hostError}</p>{/if}
		<div class="rule-list">
			{#each data.hosts as h (h.actorId)}
				<div class="row items-center">
					<span class="text-xs text-muted">{h.role === 'host' ? '主催' : '共同主催'}</span>
					<span class="flex flex-wrap items-center gap-3">
						<a href="/@{h.handle}" class="font-serif text-[1.05rem] font-bold hover:text-accent-ink">{h.name}</a>
						<span class="text-xs text-muted">@{h.handle}</span>
						{#if data.hosts.length > 1}
							{@const self = h.actorId === data.myActorId}
							<form method="POST" action="?/removeHost" onsubmit={(e) => { if (!confirm(self ? '自分を主催から外しますか？' : `${h.name} を主催から外しますか？`)) e.preventDefault(); }}>
								<input type="hidden" name="actorId" value={h.actorId} />
								<button type="submit" class="text-xs text-muted hover:text-accent-ink">{self ? '自分を外す' : '外す'}</button>
							</form>
						{/if}
					</span>
				</div>
			{/each}
		</div>
		<form method="POST" action="?/addHost" class="mt-4 flex max-w-md items-center gap-2">
			<input name="handle" required class="input" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="加える相手の @ID" aria-label="主催に加える相手の @ID" />
			<button type="submit" class="btn shrink-0">加える</button>
		</form>
	</section>

	<section class="mt-12 border-t border-line pt-6">
		<h2 class="section-title mb-4 text-[1.25rem]">壁</h2>
		<WallControl open={data.wallOpen} painted={form !== null && 'painted' in form} what="この間のページ" />
	</section>
	{/if}

	{#if form && 'othersMade' in form}<p class="mt-12 rounded-sm bg-accent-soft px-4 py-2 text-sm text-accent-ink" role="status">ほかの人の会にしました。</p>{/if}
	{#if data.canMakeOthers}
	<section class="mt-12 border-t border-line pt-6">
		<h2 class="section-title text-[1.25rem]">ほかの人の会にする</h2>
		<p class="mt-4 mb-4 text-sm text-muted">主催を外します。残るのは題・日時・区画・告知のリンクだけです{#if data.series}（{data.series}の回すべて）{/if}。元には戻せません。</p>
		{#if form && 'othersError' in form}<p class="mb-4 rounded-sm bg-accent-soft px-4 py-2 text-sm text-accent-ink" role="alert">{form.othersError}</p>{/if}
		<form method="POST" action="?/makeOthers" onsubmit={(e) => { if (!confirm('主催を外して、ほかの人の会にしますか？元に戻せません。')) e.preventDefault(); }}>
			<button type="submit" class="btn">ほかの人の会にする</button>
		</form>
	</section>
	{/if}

	<div class="mt-12 flex flex-wrap gap-3 border-t border-line pt-6">
		{#if data.status === 'cancelled'}
			<form method="POST" action="?/reopen"><button type="submit" class="btn">中止を取り消す</button></form>
		{:else}
			<form method="POST" action="?/cancel" onsubmit={(e) => { if (!confirm('この間を中止にしますか？')) e.preventDefault(); }}>
				<button type="submit" class="btn">中止にする</button>
			</form>
		{/if}
		<form method="POST" action="?/delete" onsubmit={(e) => { if (!confirm('この間を削除しますか？元に戻せません。')) e.preventDefault(); }}>
			<button type="submit" class="btn text-accent-ink">{data.series ? 'この回を削除する' : '削除する'}</button>
		</form>
		{#if data.series}
			<form method="POST" action="?/deleteFollowing" onsubmit={(e) => { if (!confirm('この回と、この先の回をすべて削除して、繰り返しを終えますか？元に戻せません。')) e.preventDefault(); }}>
				<button type="submit" class="btn text-accent-ink">この回から先を削除する</button>
			</form>
		{/if}
	</div>
		</div>
	</div>
</section>
