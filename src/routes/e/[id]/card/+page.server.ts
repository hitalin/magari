import { error } from "@sveltejs/kit";
import { getEvent } from "#lib/server/events.ts";
import type { PageServerLoad } from "./$types";

// 撮るだけのページなので、JS は送らない
export const csr = false;

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const event = await getEvent(locals.db, params.id);
	if (!event) error(404, "間が見つかりません");
	// ?center: フライヤーだけを中央に置いた版（src/lib/card.ts の CardShape）
	return { event, center: url.searchParams.has("center") };
};
