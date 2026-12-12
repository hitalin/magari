import { env } from "cloudflare:workers";
import { fail, redirect } from "@sveltejs/kit";
import { RESUME } from "#lib/resume.ts";
import { parseCalendarInput } from "#lib/server/import/calendar-url.ts";
import { CalendarFetchError, connectCalendar } from "#lib/server/import/run.ts";
import { requireLogin } from "#lib/server/me.ts";
import { createManagedActor } from "#lib/server/spaces.ts";
import { parseNewActorForm } from "#lib/space-form.ts";
import type { Actions, PageServerLoad } from "./$types";

// ログインしていなくても開く。書いてから、ログインしてそのまま作る（GuestSubmit.svelte）。
// 自分のページ（人）は要らない。店のアカウントで入って、店のページだけを作れる
export const load: PageServerLoad = ({ locals, url }) => ({
	guest: locals.session ? null : { xEnabled: !!env.X_CLIENT_ID },
	// ログインから戻ってきた。ログインの前に書いた中身を、そのまま送る
	resume: !!locals.session && url.searchParams.has(RESUME),
});

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const session = requireLogin(locals);
		const form = await request.formData();
		const raw = {
			handle: String(form.get("handle") ?? ""),
			name: String(form.get("name") ?? ""),
			kind: String(form.get("kind") ?? "space"),
			region: String(form.get("region") ?? ""),
			calendar: String(form.get("calendar") ?? "").trim(),
		};
		const parsed = parseNewActorForm(
			raw.handle,
			raw.name,
			raw.kind,
			raw.region,
		);
		if (!parsed.ok) return fail(400, { error: parsed.error, ...raw });
		// 予定表をつなげるのは場だけ
		const calendar = parsed.kind === "space" ? raw.calendar : "";
		const calendarUrl = calendar ? parseCalendarInput(calendar) : null;
		if (calendar && !calendarUrl)
			return fail(400, {
				error:
					"予定表の URL を読み取れませんでした。Google カレンダーの URL かカレンダー ID、iCal の URL（https://）を入れてください",
				...raw,
			});
		const result = await createManagedActor(locals.db, {
			userId: session.user.id,
			...parsed,
		});
		if ("error" in result) return fail(400, { error: result.error, ...raw });
		if (!calendarUrl) redirect(303, `/@${result.handle}/edit`);
		try {
			await connectCalendar(
				locals.db,
				{ ...parsed, id: result.id, url: null },
				calendarUrl,
			);
		} catch (e) {
			if (!(e instanceof CalendarFetchError)) throw e;
			// ページはもう出来ている。予定表は、編集画面で入れ直してもらう
			redirect(
				303,
				`/@${result.handle}/edit?calendar=${encodeURIComponent(calendar)}`,
			);
		}
		// 写した会が並んだページへ
		redirect(303, `/@${result.handle}`);
	},
};
