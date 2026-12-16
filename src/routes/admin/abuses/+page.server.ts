import { fail } from "@sveltejs/kit";
import { parseModerationTarget } from "#lib/report-form.ts";
import { requireAdmin } from "#lib/server/admin.ts";
import {
	deleteReport,
	listReports,
	markReportHandled,
	setHidden,
} from "#lib/server/moderation.ts";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals }) => {
	requireAdmin(locals);
	const reports = await listReports(locals.db);
	return {
		// 連絡の対象が非表示にできる形（@handle か会の URL）なら、その場で非表示にするボタンを出す
		reports: reports.map((r) => ({
			...r,
			canHide: r.about !== null && parseModerationTarget(r.about) !== null,
		})),
	};
};

export const actions: Actions = {
	deleteReport: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		await deleteReport(locals.db, String(form.get("id") ?? ""));
	},
	// 対応済みにする。消さずに、いつ何をしたかを残す
	handle: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const note = String(form.get("note") ?? "").trim();
		await markReportHandled(
			locals.db,
			String(form.get("id") ?? ""),
			note ? note.slice(0, 500) : null,
		);
	},
	// まず非表示にする（消さない）。対象は @handle か会の URL / ID
	hide: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const target = parseModerationTarget(String(form.get("target") ?? ""));
		if (!target)
			return fail(400, { hideError: "@ID か会の URL を入れてください" });
		if (!(await setHidden(locals.db, target, true)))
			return fail(400, { hideError: "その対象は見つかりません" });
	},
};
