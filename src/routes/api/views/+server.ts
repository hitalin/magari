import { env } from "cloudflare:workers";
import { countView } from "#lib/server/views.ts";
import type { ViewTarget } from "#lib/views.ts";
import type { RequestHandler } from "./$types";

// ページか会が 1 回見られた、という知らせ（src/lib/views.ts の reportView）。誰が見たかは残さない。
// ログイン中の人（載せる側）が見たぶんは数えない。数えても数えなくても、同じ返事をする
export const POST: RequestHandler = async ({
	locals,
	request,
	getClientAddress,
}) => {
	const done = new Response(null, { status: 204 });
	if (locals.session) return done;
	const { success } = await env.VIEW_LIMIT.limit({ key: getClientAddress() });
	if (!success) return done;
	const body = (await request.json().catch(() => null)) as ViewTarget | null;
	if (
		(body?.kind === "actor" || body?.kind === "event") &&
		typeof body.key === "string" &&
		body.key.length <= 40
	)
		await countView(locals.db, { kind: body.kind, key: body.key });
	return done;
};
