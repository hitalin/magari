import type { LayoutLoad } from "./$types";

export type Follow = {
	x?: { account: string; url: string };
	misskey?: { account: string; url: string };
};

// 運営がつないでいるアカウント（全員に同じもの）。読めなくても、ページは出す
export const load: LayoutLoad = async ({ fetch }) => {
	const res = await fetch("/api/follow").catch(() => null);
	return { follow: (res?.ok ? await res.json() : {}) as Follow };
};
