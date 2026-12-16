import { fail } from "@sveltejs/kit";
import { parseHandleInput } from "#lib/id.ts";
import { parseModerationTarget } from "#lib/report-form.ts";
import { requireAdmin } from "#lib/server/admin.ts";
import {
	blockHandle,
	blockTitle,
	listBlockedHandles,
	listBlockedTitles,
	listHidden,
	setHidden,
	unblockHandle,
	unblockTitle,
} from "#lib/server/moderation.ts";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals }) => {
	requireAdmin(locals);
	const [blocked, hidden, blockedTitles] = await Promise.all([
		listBlockedHandles(locals.db),
		listHidden(locals.db),
		listBlockedTitles(locals.db),
	]);
	return { blocked, hidden, blockedTitles };
};

export const actions: Actions = {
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
	unhide: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const target = parseModerationTarget(String(form.get("target") ?? ""));
		if (target) await setHidden(locals.db, target, false);
	},
	block: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const handle = parseHandleInput(String(form.get("handle") ?? ""));
		if (!handle) return fail(400, { error: "ID が正しくありません" });
		const note = String(form.get("note") ?? "").trim();
		await blockHandle(locals.db, handle, note ? note.slice(0, 200) : null);
	},
	unblock: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		await unblockHandle(locals.db, String(form.get("handle") ?? ""));
	},
	// 載せないでと言われた主催の名前。題にこの語が入った会は、次の取り込みから写さない
	blockTitle: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const phrase = String(form.get("phrase") ?? "").trim();
		// 1 文字の語は関係のない会まで巻き込む
		if (phrase.replace(/\s+/g, "").length < 2 || phrase.length > 50)
			return fail(400, { titleError: "2〜50 文字で入れてください" });
		const note = String(form.get("note") ?? "").trim();
		await blockTitle(locals.db, phrase, note ? note.slice(0, 200) : null);
	},
	unblockTitle: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		await unblockTitle(locals.db, String(form.get("phrase") ?? ""));
	},
};
