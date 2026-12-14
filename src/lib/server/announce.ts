// 写した会の告知のポストは、誰でも知らせられる（/e/{id}/announce。ログインは要らず、誰が知らせたかは残さない）。
// ポストは公開のものだが、関係のないポストや嫌がらせを他人の会に貼れてはいけないので、
// 「その会の告知らしい」と機械が確かめられたものだけをそのまま載せ、ほかはハコの管理者と運営者が見る候補にとどめる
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

export function judgeAnnounce(
	target: AnnounceTarget,
	post: PostRead,
): "accept" | "candidate" | "reject" {
	if (post.sensitive) return "reject";
	const author = post.author?.toLowerCase();
	const host = xProfile(target.url)?.slice("https://x.com/".length);
	const known = [
		...hostHandles(`${target.title}\n${target.description ?? ""}`),
		host,
		target.spaceX,
		target.spaceMisskey,
	].map((h) => h?.toLowerCase());
	if (!author || !known.includes(author)) return "candidate";
	return about(target, `${post.text}\n${post.quoted?.text ?? ""}`)
		? "accept"
		: "candidate";
}
