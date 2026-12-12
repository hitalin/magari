// 店や主催が、自分のサイトに貼る予定の一覧（/@handle/embed）。
// ほかのページはよそのサイトに貼れない（frame-ancestors 'none'）。ここだけ開けるので、
// スクリプトもフォームも Cookie で変わる中身も置かない。リンクだけの 1 枚の HTML にする
import { formatWhen } from "./date";
import type { EventSummary } from "./types";

export const isEmbedPath = (pathname: string) =>
	/^\/@[a-z0-9_]+\/embed$/.test(pathname);

export const EMBED_CSP =
	"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors *";

const esc = (v: string) =>
	v
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");

const STYLE = `
:root{color-scheme:light dark}
body{margin:0;padding:12px 14px;font:14px/1.6 system-ui,sans-serif;color:#1c1d1f;background:#fff}
ul{list-style:none;margin:0;padding:0}
li{padding:10px 0;border-bottom:1px solid #8884}
time{display:block;font-size:12px;opacity:.7;font-variant-numeric:tabular-nums}
a{color:inherit;font-weight:700;text-decoration:none}
a:hover{text-decoration:underline}
p{margin:10px 0 0;font-size:12px;opacity:.7}
p a{font-weight:400;text-decoration:underline}
@media (prefers-color-scheme:dark){body{color:#eceae4;background:#151617}}
`.replace(/\n/g, "");

export function embedHtml(
	actor: { handle: string; name: string },
	events: EventSummary[],
	origin: string,
): string {
	const rows = events
		.map(
			(e) =>
				`<li><time datetime="${esc(e.startsAt)}">${esc(formatWhen(e))}</time><a href="${origin}/e/${esc(e.id)}" target="_blank" rel="noopener">${esc(e.title)}</a></li>`,
		)
		.join("");
	return `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(actor.name)} の予定</title><style>${STYLE}</style></head><body>${
		rows ? `<ul>${rows}</ul>` : "<p>いま決まっている予定はありません。</p>"
	}<p><a href="${origin}/@${esc(actor.handle)}" target="_blank" rel="noopener">◱ まがりで見る</a></p></body></html>`;
}

// 編集画面で見せる、貼り付け用のコード
export const embedCode = (origin: string, handle: string) =>
	`<iframe src="${origin}/@${handle}/embed" title="予定" loading="lazy" style="width:100%;height:480px;border:0"></iframe>`;
