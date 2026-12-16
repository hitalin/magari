import { fail } from "@sveltejs/kit";
import { parseModerationTarget } from "#lib/report-form.ts";
import { requireAdmin } from "#lib/server/admin.ts";
import {
	overpaint,
	overpaintTarget,
	setTargetWallOpen,
} from "#lib/server/graffiti.ts";
import type { Actions } from "./$types";

export const actions: Actions = {
	// 落書きの壁をまるごと上塗りする。対象は @handle か会の URL / ID。ground の印があれば共有の地面
	paint: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		if (form.get("ground") !== null) {
			await overpaint(locals.db, "");
			return { paintDone: "共有の地面を上塗りしました。" };
		}
		const target = parseModerationTarget(String(form.get("target") ?? ""));
		if (!target)
			return fail(400, { paintError: "@ID か会の URL を入れてください" });
		if (!(await overpaintTarget(locals.db, target)))
			return fail(400, { paintError: "その対象は見つかりません" });
		return { paintDone: "その壁を上塗りしました。" };
	},
	// 落書きの壁を閉じる・開け直す（管理者のいないページの壁は、ここでしか閉じられない）。open の印があれば開ける
	wall: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const open = form.get("open") !== null;
		const target = parseModerationTarget(String(form.get("target") ?? ""));
		if (!target)
			return fail(400, { wallError: "@ID か会の URL を入れてください" });
		if (!(await setTargetWallOpen(locals.db, target, open)))
			return fail(400, { wallError: "その対象は見つかりません" });
		return { wallDone: open ? "その壁を開けました。" : "その壁を閉じました。" };
	},
};
