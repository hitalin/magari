import { redirect } from "@sveltejs/kit";
import { requireAdmin } from "#lib/server/admin.ts";
import type { RequestHandler } from "./$types";

// 前の場所。運営への知らせ（Webhook）に残っているリンクを生かす
export const GET: RequestHandler = ({ locals }) => {
	requireAdmin(locals);
	redirect(308, "/admin/abuses");
};
