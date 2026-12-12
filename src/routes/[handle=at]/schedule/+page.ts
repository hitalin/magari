import { error } from "@sveltejs/kit";
import { cacheLike } from "#lib/cache.ts";
import type { ActorPage } from "#lib/types.ts";
import type { PageLoad } from "./$types";

// ページと同じ API から、これからの間をもらう（画像と告知文は、ブラウザの中で作る）
export const load: PageLoad = async ({ fetch, params, setHeaders }) => {
	const res = await fetch(`/api/actors/${params.handle}`);
	if (!res.ok) error(res.status, "見つかりません");
	cacheLike(res, setHeaders);
	const { actor, events } = (await res.json()) as ActorPage;
	return { actor, events };
};
