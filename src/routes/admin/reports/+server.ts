import { redirect } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";

// 前の場所。運営への知らせ（Webhook）に残っているリンクを生かす
export const GET: RequestHandler = () => redirect(308, "/admin/abuses");
