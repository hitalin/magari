import { redirect } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";

// 取り下げの URL は /takedown に揃えた。前の URL（貼られたリンク、キャッシュに残った会のページ）から送る
export const GET: RequestHandler = () => redirect(301, "/takedown");
