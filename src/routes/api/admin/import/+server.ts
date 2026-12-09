import { env } from "cloudflare:workers";
import { error, json } from "@sveltejs/kit";
import { getDb } from "#lib/server/db/index.ts";
import { runImports } from "#lib/server/import/run.ts";
import type { RequestHandler } from "./$types";

// 手動で取り込みを走らせる（Cron と同じ処理）。Authorization: Bearer <IMPORT_TOKEN>
// 取り込みはオプトイン。IMPORT_ENABLED=1 の環境でだけ動く
// ?pastDays=60 で、済んだ会も元の予定表から写し直す（消えた会の URL を戻すとき）
export const POST: RequestHandler = async ({ request, url }) => {
	if (env.IMPORT_ENABLED !== "1") error(404, "not found");
	const token = request.headers
		.get("authorization")
		?.replace(/^Bearer\s+/i, "");
	if (!env.IMPORT_TOKEN || token !== env.IMPORT_TOKEN)
		error(401, "unauthorized");
	// 書き込みは primary へ
	const pastDays = Number(url.searchParams.get("pastDays")) || undefined;
	const results = await runImports(getDb(env.DB), { pastDays });
	return json({ ranAt: new Date().toISOString(), results });
};
