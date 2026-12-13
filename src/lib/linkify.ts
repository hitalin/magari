// 文の中の URL を、押せる部分として切り出す（会の説明に使う）。
// リンクにするのは http(s) だけで、出す文字は URL そのもの（行き先を別の言葉で隠せないように）
export type TextPart = { text: string; url?: string };

// 日本語の文に続けて書かれた URL が、後ろの句読点や括弧を巻き込まないように切る
const URL_PATTERN = /https?:\/\/[^\s<>"'（）「」、。]+/g;
const TRAILING = /[.,!?:;)\]]+$/;

export function linkify(text: string): TextPart[] {
	const parts: TextPart[] = [];
	let last = 0;
	for (const m of text.matchAll(URL_PATTERN)) {
		const url = m[0].replace(TRAILING, "");
		if (m.index > last) parts.push({ text: text.slice(last, m.index) });
		parts.push({ text: url, url });
		last = m.index + url.length;
	}
	if (last < text.length) parts.push({ text: text.slice(last) });
	return parts;
}
