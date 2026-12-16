import { env } from "cloudflare:workers";
import { error } from "@sveltejs/kit";

// 運営者（ADMIN_HANDLE の本人）だけ。ほかの人には無いページに見せる
export function requireAdmin(locals: App.Locals) {
	if (!env.ADMIN_HANDLE || locals.actor?.handle !== env.ADMIN_HANDLE)
		error(404, "見つかりません");
}
