// 写した会の告知のポストは、誰でも知らせられる（/e/{id}/announce。ログインは要らず、誰が知らせたかは残さない）。
// 知らされたポストは、閲覧注意のものを除いて、そのまま告知にする（善意を信じる。見てから載せると、見る人の手が回らない）。
// 「その会の告知らしい」と機械が確かめられなかったものは、誰でも外せて、確かめられたポストで置き換えられる（載せるのと同じ軽さで戻せる）
import { parsePost } from "../post-embed.ts";
import { fold, hostHandles, xProfile } from "./import/normalize.ts";
import type { PostRead } from "./post-flyer.ts";

export type AnnounceTarget = {
	title: string;
	description: string | null;
	// 予定表から拾った告知の URL（主催の X のプロフィールのことが多い）
	url: string | null;
	startsAt: Date;
	// 会のハコの公式アカウント
	spaceX: string | null;
	spaceMisskey: string | null;
};

const JST_OFFSET_MS = 9 * 3_600_000;

// ポストの文に、会の日付（JST）か題が出てくるか
function about(target: AnnounceTarget, text: string): boolean {
	const plain = text.normalize("NFKC");
	const jst = new Date(target.startsAt.getTime() + JST_OFFSET_MS);
	const m = jst.getUTCMonth() + 1;
	const d = jst.getUTCDate();
	const dated = new RegExp(
		`(?<!\\d)${m}\\s*[/.月]\\s*${d}(?!\\d)|(?<![\\d/.月])${d}日`,
	).test(plain);
	// 題のうち、括弧の中（主催の名前や「昼」）を除いた部分
	const name = fold(
		target.title.normalize("NFKC").replace(/[([【][^)\]】]*[)\]】]/g, ""),
	);
	return dated || (name.length >= 4 && fold(plain).includes(name));
}

// 会の主催の X の ID（小文字）。予定表の告知のアカウントと、題・説明に書かれた ID
const hostsOf = (target: {
	title: string;
	description?: string | null;
	url?: string | null;
}): string[] =>
	[
		...hostHandles(`${target.title}\n${target.description ?? ""}`),
		xProfile(target.url ?? null)
			?.slice("https://x.com/".length)
			.toLowerCase(),
	].filter((h) => h !== undefined);

// X でログインしている人が、その会の主催本人か（X のログインで本人と確かめてある）
export const isHostX = (target: AnnounceTarget, x: string | null): boolean =>
	!!x && hostsOf(target).includes(x.toLowerCase());

// 載せないと本人が決めた主催（/takedown。xs は小文字の X の ID）の会か
export const optedOut = (
	target: Parameters<typeof hostsOf>[0],
	xs: ReadonlySet<string>,
): boolean => hostsOf(target).some((h) => xs.has(h));

// byHost: 知らせたのが、ログイン中の主催本人。本人が決めた告知なので、ポストの中身は確かめない
export function judgeAnnounce(
	target: AnnounceTarget,
	post: PostRead,
	byHost = false,
): "accept" | "unverified" | "reject" {
	if (post.sensitive) return "reject";
	if (byHost) return "accept";
	const author = post.author?.toLowerCase();
	const known = [
		...hostsOf(target),
		target.spaceX?.toLowerCase(),
		target.spaceMisskey?.toLowerCase(),
	];
	if (!author || !known.includes(author)) return "unverified";
	return about(target, `${post.text}\n${post.quoted?.text ?? ""}`)
		? "accept"
		: "unverified";
}

// 確かめられなかった告知が、1 つの会でこの回数外されたら、知らせを受け付けなくなる（貼り替え合いを止めて、運営に知らせる）
export const MAX_REMOVALS = 3;

// 会が知らせを受け付けるか。
// open: 告知がまだポストでない（誰でも載せられる）。主催本人は、載っている告知も替えられる
// unverified: 確かめられていないポストが載っている（誰でも外せて、確かめられたポストで置き換えられる）
// closed: もうポストが載っているか、ハコの管理者や運営者が差し替えたか、外され過ぎた
export function announceState(
	ev: {
		url: string | null;
		urlOverride: string | null;
		urlUnverified: boolean;
		urlRemovals: number;
	},
	byHost: boolean,
): "open" | "unverified" | "closed" {
	if (byHost) return "open";
	if (ev.urlRemovals >= MAX_REMOVALS) return "closed";
	if (ev.urlOverride) return ev.urlUnverified ? "unverified" : "closed";
	return parsePost(ev.url) ? "closed" : "open";
}
