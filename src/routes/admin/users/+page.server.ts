import { fail } from "@sveltejs/kit";
import { parseHandleInput } from "#lib/id.ts";
import { requireAdmin } from "#lib/server/admin.ts";
import { purgeHostModerations } from "#lib/server/host-moderations.ts";
import { addMember } from "#lib/server/spaces.ts";
import type { Actions } from "./$types";

export const actions: Actions = {
	// ページの引き取り。申し出た人だと確かめてから、その人をハコ・団体のページの管理者に加える
	handover: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const page = parseHandleInput(String(form.get("page") ?? ""));
		const person = parseHandleInput(String(form.get("person") ?? ""));
		if (!page || !person)
			return fail(400, { handoverError: "ページと人の @ID を入れてください" });
		const result = await addMember(locals.db, page, person);
		if ("error" in result) return fail(400, { handoverError: result.error });
		return {
			handoverDone: `${result.person} を ${result.page} の管理者に加えました。`,
		};
	},
	// 主催どうしの関係のメモを消してほしいと言われたとき。運営は中身を読めず、そのページのぶんをまとめて消すだけ
	purgeModerations: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const handle = parseHandleInput(String(form.get("handle") ?? ""));
		const removed = handle
			? await purgeHostModerations(locals.db, handle)
			: null;
		if (removed === null)
			return fail(400, { moderationsError: "そのページはありません" });
		return { moderationsDone: `@${handle} のメモを ${removed} 件消しました。` };
	},
};
