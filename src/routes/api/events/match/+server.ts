import { env } from "cloudflare:workers";
import { error, json } from "@sveltejs/kit";
import { dayKey } from "#lib/date.ts";
import { listEventsToRead } from "#lib/server/events.ts";
import {
	clefRunner,
	MATCH_DAYS,
	MAX_WISH,
	matchEvents,
} from "#lib/server/match.ts";
import type { RequestHandler } from "./$types";

// 同じ言葉の読み取りを使い回す間。会は毎時の取り込みで変わるので、長くは持たない
const KEEP_SECONDS = 30 * 60;

// 言葉で絞る。{ wish } に合う会の ID を返す（読むのは、いまから MATCH_DAYS 日のあいだの会）。
// 言葉は Workers AI に渡すだけで、保存しない。URL に載せると記録に残るので POST で受け、
// 使い回しの鍵（Cache API）は言葉のハッシュにする
export const POST: RequestHandler = async ({
	locals,
	request,
	url,
	getClientAddress,
}) => {
	const body = (await request.json().catch(() => null)) as {
		wish?: unknown;
	} | null;
	const wish =
		typeof body?.wish === "string" ? body.wish.trim().slice(0, MAX_WISH) : "";
	if (!wish) error(400, "言葉を入れてください");

	const now = new Date();
	// 日付が変わると「明日」の指す日が変わるので、鍵に今日を入れる
	const digest = await crypto.subtle.digest(
		"SHA-256",
		new TextEncoder().encode(`v1\n${dayKey(now)}\n${wish}`),
	);
	const cacheKey = `${url.origin}/api/events/match/${[...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
	// vite dev には無い
	const cache = (globalThis.caches as unknown as { default: Cache } | undefined)
		?.default;
	const cached = await cache?.match(cacheKey);
	// キャッシュから出た応答はヘッダーを書き換えられない（hooks がキャッシュのヘッダーを付ける）ので、作り直して返す
	if (cached) return json(await cached.json());

	// キャッシュに無い読み取りだけが枠を使うので、数えるのはここから
	const { success } = await env.MATCH_LIMIT.limit({
		key: getClientAddress(),
	});
	if (!success) error(429, "少し待ってから、もう一度試してください");

	const events = await listEventsToRead(
		locals.db,
		new Date(now.getTime() + MATCH_DAYS * 86_400_000),
		now,
	);
	const result = await matchEvents(clefRunner(env.AI), wish, events, now);
	// 無料枠が尽きたときなど
	if (!result) error(503, "いまは読めません。明日また試してください");

	const response = json({ ids: result.ids, days: MATCH_DAYS });
	if (cache && result.complete) {
		const copy = response.clone();
		copy.headers.set("cache-control", `public, max-age=${KEEP_SECONDS}`);
		await cache.put(cacheKey, copy);
	}
	return response;
};
