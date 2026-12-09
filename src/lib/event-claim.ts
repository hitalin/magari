// 写した会を、主催がその場で引き取るための照らし先。
// 店の予定表に、その会の告知として書かれた X のアカウント（プロフィールかポストの URL）だけを使う。
// 題に書かれた名前は誰でも名乗れるので使わない

// x.com/{ここ} がアカウントでない URL
const NOT_ACCOUNT = new Set([
	"i",
	"intent",
	"home",
	"search",
	"hashtag",
	"share",
	"explore",
	"settings",
	"messages",
	"notifications",
	"compose",
	"login",
]);

// 引き取れる X の ID（@ なし）。引き取れない会は null:
// 予定表から写した会でない、もう主催がいる、告知が X のアカウントでない
export function eventClaimX(event: {
	source: string | null;
	url: string | null;
	hosts: unknown[];
}): string | null {
	if (!event.source?.endsWith("/main") || event.hosts.length || !event.url)
		return null;
	let u: URL;
	try {
		u = new URL(event.url);
	} catch {
		return null;
	}
	const host = u.hostname.toLowerCase().replace(/^(www|m|mobile)\./, "");
	if (host !== "x.com" && host !== "twitter.com") return null;
	const id = u.pathname.match(/^\/([A-Za-z0-9_]{1,15})(?:\/|$)/)?.[1];
	return id && !NOT_ACCOUNT.has(id.toLowerCase()) ? id : null;
}
