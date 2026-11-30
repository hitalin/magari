import { error, json } from "@sveltejs/kit";
import {
	deletePushSubscription,
	savePushSubscription,
} from "#lib/server/notify.ts";
import { parseSubscription } from "#lib/server/push.ts";
import type { RequestHandler } from "./$types";

// 通知の届け先（このブラウザ）を控える・消す。「自分」のページの「通知」から呼ぶ（PushToggle.svelte）

// 本文はブラウザの PushSubscription.toJSON()
export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.session) error(401, "ログインが要ります");
	const target = parseSubscription(await request.json().catch(() => null));
	if (!target) error(400, "このブラウザの通知は、まだ扱えません");
	await savePushSubscription(locals.db, locals.session.user.id, target);
	return json({ ok: true });
};

export const DELETE: RequestHandler = async ({ locals, request }) => {
	if (!locals.session) error(401, "ログインが要ります");
	const { endpoint } = ((await request.json().catch(() => null)) ?? {}) as {
		endpoint?: unknown;
	};
	if (typeof endpoint !== "string") error(400, "届け先がありません");
	await deletePushSubscription(locals.db, locals.session.user.id, endpoint);
	return json({ ok: true });
};
