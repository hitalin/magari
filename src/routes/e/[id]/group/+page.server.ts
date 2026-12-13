import { env } from "cloudflare:workers";
import { error, fail, redirect } from "@sveltejs/kit";
import { eq } from "drizzle-orm";
import { parseHandleInput } from "#lib/id.ts";
import { events } from "#lib/server/db/schema.ts";
import {
	getEditableEvent,
	listManagedActorIds,
	requireLogin,
} from "#lib/server/me.ts";
import { getGroupRef, setEventGroup } from "#lib/server/spaces.ts";
import type { Actions, PageServerLoad } from "./$types";

// 会を界隈（団体）に入れられるのは、その会を直せる人。入っている団体の管理者は、外すことだけできる。
// ハコが載せたほかの人の会は、本人の承諾が無いので入れない（入っていれば外すだけ）。
// 写した会は題の語で入る（sources.ts の titles）ので、ここでは扱わない
async function groupable(locals: App.Locals, id: string) {
	const session = requireLogin(locals, `/e/${id}/group`);
	const managed = await listManagedActorIds(
		locals.db,
		session.user.id,
		locals.actor,
		env.ADMIN_HANDLE,
	);
	const editable = await getEditableEvent(
		locals.db,
		id,
		session.user.id,
		managed,
	);
	if (editable) return { ev: editable, canJoin: !editable.postedBySpace };
	const [ev] = await locals.db
		.select()
		.from(events)
		.where(eq(events.id, id))
		.limit(1);
	if (!ev || ev.source || !ev.groupId || !managed.includes(ev.groupId))
		error(404, "その間は見つからないか、変えられません");
	return { ev, canJoin: false };
}

export const load: PageServerLoad = async ({ locals, params }) => {
	const { ev, canJoin } = await groupable(locals, params.id);
	return {
		id: params.id,
		title: ev.title,
		repeats: ev.seriesId !== null,
		canJoin,
		group: ev.groupId ? await getGroupRef(locals.db, ev.groupId) : null,
	};
};

export const actions: Actions = {
	// 空で保存すると抜ける
	default: async ({ request, locals, params }) => {
		const { ev, canJoin } = await groupable(locals, params.id);
		const input = canJoin
			? String((await request.formData()).get("group") ?? "").trim()
			: "";
		const handle = input ? parseHandleInput(input) : null;
		if (input && !handle)
			return fail(400, { group: input, error: "団体の @ID を入れてください" });
		const result = await setEventGroup(locals.db, ev, handle);
		if ("error" in result)
			return fail(400, { group: input, error: result.error });
		redirect(303, `/e/${params.id}`);
	},
};
