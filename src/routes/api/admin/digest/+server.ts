import { env } from "cloudflare:workers";
import { error, json } from "@sveltejs/kit";
import { dayKey } from "#lib/date.ts";
import { getDb } from "#lib/server/db/index.ts";
import { loadDigest } from "#lib/server/digest-load.ts";
import { misskeyDraft } from "#lib/server/digest-misskey.ts";
import { sendDigest, sendMisskeyDigest } from "#lib/server/digest-send.ts";
import { xDrafts } from "#lib/server/digest-x.ts";
import type { RequestHandler } from "./$types";

// 運営のアカウントが知らせる「きょうの会」を、投稿せずに見る。Authorization: Bearer <IMPORT_TOKEN>
// ?day=2026-12-17 で、その日の分（無ければ今日。時刻は今のまま当てるので、済んだ日は「もうすぐ終わる」で落ちる会がある）
function authorize(request: Request) {
	const token = request.headers
		.get("authorization")
		?.replace(/^Bearer\s+/i, "");
	if (!env.IMPORT_TOKEN || token !== env.IMPORT_TOKEN)
		error(401, "unauthorized");
}

export const GET: RequestHandler = async ({ request, url }) => {
	authorize(request);
	const now = new Date();
	const day = url.searchParams.get("day") ?? dayKey(now);
	if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) error(400, "day");
	const { rows, dropped, failing } = await loadDigest(getDb(env.DB), day, now);
	const x = xDrafts(day, rows);
	return json({
		day,
		x: x.drafts,
		misskey: misskeyDraft(day, rows, env.PUBLIC_ORIGIN),
		dropped: [...dropped, ...x.dropped],
		failing,
	});
};

// きょうの分を X に投稿する（Cron から毎日 11:50）。日は選べない（済んだ日の分を、あとから出さない）
// ?channel=misskey で、Misskey に出す（無ければ X）
export const POST: RequestHandler = async ({ request, url }) => {
	authorize(request);
	const db = getDb(env.DB);
	return json(
		url.searchParams.get("channel") === "misskey"
			? await sendMisskeyDigest(db)
			: await sendDigest(db),
	);
};
