import { describe, expect, it } from "vitest";
import {
	EMBED_CSP,
	embedCode,
	embedHtml,
	isEmbedPath,
	parseEmbedOptions,
} from "./embed";
import type { EventSummary } from "./types";

const event = (over: Partial<EventSummary>): EventSummary => ({
	id: "abc",
	title: "カレーの会",
	startsAt: "2026-12-20T10:00:00.000Z",
	endsAt: "2026-12-20T13:00:00.000Z",
	allDay: false,
	area: null,
	locationName: null,
	onlineUrl: null,
	space: null,
	room: null,
	hosts: [],
	flyerUrl: null,
	flyerLook: null,
	...over,
});
const shop = { handle: "curry_shop", name: "カレー屋" };

describe("isEmbedPath", () => {
	it("ページの埋め込みだけ。ほかのページは、よそのサイトに貼らせない", () => {
		expect(isEmbedPath("/@curry_shop/embed")).toBe(true);
		expect(isEmbedPath("/@curry_shop")).toBe(false);
		expect(isEmbedPath("/@curry_shop/edit")).toBe(false);
		expect(isEmbedPath("/@curry_shop/embed/x")).toBe(false);
	});
});

describe("embedHtml", () => {
	it("これからの間を、日時と題で並べ、イベントカレンダー◱の会のページへ別のタブで飛ばす", () => {
		const html = embedHtml(shop, [event({})], "https://magari.cc");
		expect(html).toContain("12月20日(日) 19:00〜22:00");
		expect(html).toContain(
			'<a href="https://magari.cc/e/abc" target="_blank" rel="noopener">カレーの会</a>',
		);
		expect(html).toContain('href="https://magari.cc/@curry_shop"');
	});
	it("題と名前はエスケープする", () => {
		const html = embedHtml(
			{ handle: "curry_shop", name: "A&B" },
			[event({ title: '<script>alert("x")</script>' })],
			"https://magari.cc",
		);
		expect(html).not.toContain("<script>");
		expect(html).toContain("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
		expect(html).toContain("A&amp;B");
	});
	it("予定が無いときは、そう書く", () => {
		expect(embedHtml(shop, [], "https://magari.cc")).toContain(
			"いま決まっている予定はありません",
		);
	});
});

describe("embedHtml の見せ方", () => {
	const flyer = "/i/flyers/k3m9-600x800.jpg";
	it("上げたフライヤーは、縮めた版を題の横に出す。CSP は自サイトの画像だけ通す", () => {
		const html = embedHtml(
			shop,
			[event({ flyerUrl: flyer })],
			"https://magari.cc",
		);
		expect(html).toContain(`<img src="https://magari.cc${flyer}?w=480"`);
		expect(EMBED_CSP).toContain("img-src 'self'");
	});
	it("フライヤーを出さない設定と、よそに置かれた画像では、絵を出さない", () => {
		expect(
			embedHtml(shop, [event({ flyerUrl: flyer })], "https://magari.cc", {
				theme: "auto",
				flyers: false,
			}),
		).not.toContain("<img");
		expect(
			embedHtml(
				shop,
				[event({ flyerUrl: "https://example.com/a.jpg" })],
				"https://magari.cc",
			),
		).not.toContain("<img");
	});
	it("題の下に、そのページ自身を除いた主催とハコを添える", () => {
		const html = embedHtml(
			shop,
			[
				event({
					space: { handle: "curry_shop", name: "カレー屋", kind: "space" },
					hosts: [{ handle: "taro", name: "太郎", kind: "person" }],
				}),
				event({
					id: "def",
					space: { handle: "other", name: "よその店", kind: "space" },
					hosts: [{ handle: "curry_shop", name: "カレー屋", kind: "space" }],
				}),
			],
			"https://magari.cc",
		);
		expect(html).toContain("<small>太郎</small>");
		expect(html).toContain("<small>よその店</small>");
	});
	it("見た目を決めると、端末の設定に合わせない", () => {
		const auto = embedHtml(shop, [], "https://magari.cc");
		const dark = embedHtml(shop, [], "https://magari.cc", {
			theme: "dark",
			flyers: true,
		});
		const light = embedHtml(shop, [], "https://magari.cc", {
			theme: "light",
			flyers: true,
		});
		expect(auto).toContain("prefers-color-scheme");
		expect(dark).not.toContain("prefers-color-scheme");
		expect(dark).toContain("background:#151617");
		expect(light).not.toContain("#151617");
	});
	it("予定表の購読へのリンクを添える", () => {
		expect(embedHtml(shop, [], "https://magari.cc")).toContain(
			'href="webcal://magari.cc/@curry_shop/feed.ics"',
		);
	});
});

describe("parseEmbedOptions", () => {
	it("知らない値は既定に戻す", () => {
		expect(parseEmbedOptions(new URLSearchParams(""))).toEqual({
			theme: "auto",
			flyers: true,
		});
		expect(
			parseEmbedOptions(new URLSearchParams("theme=dark&flyers=0")),
		).toEqual({ theme: "dark", flyers: false });
		expect(parseEmbedOptions(new URLSearchParams("theme=pink"))).toEqual({
			theme: "auto",
			flyers: true,
		});
	});
});

describe("embedCode", () => {
	it("既定と違う見せ方だけを URL に書く", () => {
		expect(
			embedCode("https://magari.cc", "curry_shop", {
				theme: "dark",
				flyers: false,
			}),
		).toContain(
			'src="https://magari.cc/@curry_shop/embed?theme=dark&flyers=0"',
		);
	});
	it("サイトに貼る iframe", () => {
		expect(embedCode("https://magari.cc", "curry_shop")).toBe(
			'<iframe src="https://magari.cc/@curry_shop/embed" title="予定" loading="lazy" style="width:100%;height:480px;border:0"></iframe>',
		);
	});
});
