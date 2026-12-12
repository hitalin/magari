import { describe, expect, it } from "vitest";
import { embedCode, embedHtml, isEmbedPath } from "./embed";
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
	it("これからの間を、日時と題で並べ、まがりの会のページへ別のタブで飛ばす", () => {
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

describe("embedCode", () => {
	it("サイトに貼る iframe", () => {
		expect(embedCode("https://magari.cc", "curry_shop")).toBe(
			'<iframe src="https://magari.cc/@curry_shop/embed" title="予定" loading="lazy" style="width:100%;height:480px;border:0"></iframe>',
		);
	});
});
