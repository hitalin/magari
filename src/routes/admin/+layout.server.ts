import { env } from "cloudflare:workers";
import { error } from "@sveltejs/kit";
import type { LayoutServerLoad } from "./$types";

// /admin より下は、運営者（ADMIN_HANDLE の本人）だけ。ほかの人には無いページに見せる。
// form action はこの load を通らないので、各ページの action でも同じことを確かめている
export const load: LayoutServerLoad = ({ locals }) => {
	if (!env.ADMIN_HANDLE || locals.actor?.handle !== env.ADMIN_HANDLE)
		error(404, "見つかりません");
};
