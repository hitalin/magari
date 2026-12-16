// 店や主催が、自分のサイトに貼る予定の一覧（/@handle/embed）。
// ほかのページはよそのサイトに貼れない（frame-ancestors 'none'）。ここだけ開けるので、
// スクリプトもフォームも Cookie で変わる中身も置かない。リンクと自サイトの画像だけの 1 枚の HTML にする
import { formatWhen } from "./date";
import { eventWith } from "./share";
import type { EventSummary } from "./types";

export const isEmbedPath = (pathname: string) =>
	/^\/@[a-z0-9_]+\/embed$/.test(pathname);

export const EMBED_CSP =
	"default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors *";

// 貼る側が URL で選べる見せ方。theme は貼る先のサイトの地の色に合わせる（auto は見る人の端末の設定）
export type EmbedOptions = {
	theme: "auto" | "light" | "dark";
	flyers: boolean;
};

export function parseEmbedOptions(q: URLSearchParams): EmbedOptions {
	const theme = q.get("theme");
	return {
		theme: theme === "light" || theme === "dark" ? theme : "auto",
		flyers: q.get("flyers") !== "0",
	};
}

const esc = (v: string) =>
	v
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");

const STYLE = `
body{margin:0;padding:12px 14px;font:14px/1.6 system-ui,sans-serif;color:#1c1d1f;background:#fff}
ul{list-style:none;margin:0;padding:0}
li{display:flex;gap:12px;align-items:center;padding:10px 0;border-bottom:1px solid #8884}
img{flex:none;width:56px;height:56px;object-fit:cover;border-radius:2px}
div{min-width:0}
time,small{display:block;font-size:12px;opacity:.7}
time{font-variant-numeric:tabular-nums}
a{color:inherit;font-weight:700;text-decoration:none}
a:hover{text-decoration:underline}
p{margin:10px 0 0;font-size:12px;opacity:.7}
p a{margin-right:1em;font-weight:400;text-decoration:underline}
`.replace(/\n/g, "");
const DARK = "body{color:#eceae4;background:#151617}";
const THEME_STYLE = {
	auto: `:root{color-scheme:light dark}@media (prefers-color-scheme:dark){${DARK}}`,
	light: ":root{color-scheme:light}",
	dark: `:root{color-scheme:dark}${DARK}`,
};

export function embedHtml(
	actor: { handle: string; name: string },
	events: EventSummary[],
	origin: string,
	opts: EmbedOptions = { theme: "auto", flyers: true },
): string {
	const rows = events
		.map((e) => {
			// 縮小版を作れるのは R2 の画像だけ。よそに置かれた画像は、CSP でも通さない
			const img =
				opts.flyers && e.flyerUrl?.startsWith("/i/")
					? `<img src="${origin}${esc(e.flyerUrl)}?w=480" alt="" loading="lazy">`
					: "";
			const who = eventWith(e, actor.handle);
			return `<li>${img}<div><time datetime="${esc(e.startsAt)}">${esc(formatWhen(e))}</time><a href="${origin}/e/${esc(e.id)}" target="_blank" rel="noopener">${esc(e.title)}</a>${who ? `<small>${esc(who)}</small>` : ""}</div></li>`;
		})
		.join("");
	const page = `${origin}/@${esc(actor.handle)}`;
	return `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(actor.name)} の予定</title><style>${STYLE}${THEME_STYLE[opts.theme]}</style></head><body>${
		rows ? `<ul>${rows}</ul>` : "<p>いま決まっている予定はありません。</p>"
	}<p><a href="${page}" target="_blank" rel="noopener">イベントカレンダー◱で見る</a><a href="${page.replace(/^https?:/, "webcal:")}/feed.ics" target="_blank" rel="noopener">カレンダーで購読</a></p></body></html>`;
}

// 編集画面で見せる、貼り付け用のコード。既定と違う見せ方だけを URL に書く
export function embedCode(
	origin: string,
	handle: string,
	opts: EmbedOptions = { theme: "auto", flyers: true },
): string {
	const q = [
		opts.theme !== "auto" && `theme=${opts.theme}`,
		!opts.flyers && "flyers=0",
	]
		.filter(Boolean)
		.join("&");
	return `<iframe src="${origin}/@${handle}/embed${q ? `?${q}` : ""}" title="予定" loading="lazy" style="width:100%;height:480px;border:0"></iframe>`;
}
