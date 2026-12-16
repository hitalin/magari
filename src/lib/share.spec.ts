import { describe, expect, it } from "vitest";
import {
	addMentions,
	eventPlace,
	eventShareText,
	mentionHandles,
	mentionParts,
	misskeyShareText,
	misskeyShareUrl,
	xQuoteUrl,
	xShareText,
	xShareUrl,
} from "./share";

const base = {
	title: "こーじろーさん",
	startsAt: "2026-11-09T08:00:00.000Z",
	endsAt: "2026-11-09T14:00:00.000Z",
	allDay: false,
	space: null,
	locationName: null,
	onlineUrl: null,
};
const space = {
	handle: "eden_kanda",
	name: "イベントバーエデン神田",
	kind: "space" as const,
};

describe("eventPlace", () => {
	it("ハコ > 場所の名前 > オンライン の順", () => {
		expect(eventPlace({ ...base, space, locationName: "神田" })).toBe(
			"イベントバーエデン神田",
		);
		expect(eventPlace({ ...base, locationName: "代々木公園" })).toBe(
			"代々木公園",
		);
		expect(eventPlace({ ...base, onlineUrl: "https://zoom.us/x" })).toBe(
			"オンライン",
		);
		expect(eventPlace(base)).toBeNull();
	});
});

describe("eventShareText", () => {
	it("題・日時・場所を行に分ける", () => {
		expect(eventShareText({ ...base, space })).toBe(
			"こーじろーさん\n11月9日(月) 17:00〜23:00\n📍イベントバーエデン神田",
		);
	});
	it("場所が無ければ 2 行", () => {
		expect(eventShareText(base)).toBe(
			"こーじろーさん\n11月9日(月) 17:00〜23:00",
		);
	});
});

describe("xShareUrl", () => {
	it("空白は + ではなく %20、改行は %0A で符号化する", () => {
		const url = xShareUrl("a b\nc", "https://magari.cc/e/x");
		expect(url).toBe(
			"https://x.com/intent/post?text=a%20b%0Ac&url=https%3A%2F%2Fmagari.cc%2Fe%2Fx",
		);
	});
});

describe("misskeyShareUrl", () => {
	it("Misskey Hub の共有ページへ、X と同じ符号化で渡す", () => {
		const url = misskeyShareUrl("a b\nc", "https://magari.cc/e/x");
		expect(url).toBe(
			"https://misskey-hub.net/share/?text=a%20b%0Ac&url=https%3A%2F%2Fmagari.cc%2Fe%2Fx",
		);
	});
});

describe("mentionHandles", () => {
	it("ホストの無い @name を小文字で、重複なく拾う", () => {
		expect(
			mentionHandles("営業(かほ@03skybar28 ) @Eden_Kanda @eden_kanda"),
		).toEqual(["03skybar28", "eden_kanda"]);
	});
	it("@name@host とメールアドレスは拾わない", () => {
		expect(mentionHandles("@taka@yami.ski a@example.com @ab")).toEqual([]);
	});
});

describe("misskeyShareText", () => {
	const mentions = [
		{ handle: "taka", x: "taka_x", fediverse: "@taka@yami.ski" },
		{ handle: "eden_kanda", x: "eden_kanda", fediverse: null },
		{ handle: "nosns", x: null, fediverse: null },
	];
	it("Fediverse にいる人は、そのサーバーへのメンションにする", () => {
		expect(misskeyShareText("ゲスト @Taka", mentions)).toBe(
			"ゲスト @taka@yami.ski",
		);
	});
	it("X だけの人は X へのリンクにする（@ の後ろはゼロ幅スペース）", () => {
		expect(misskeyShareText("@eden_kanda にて", mentions)).toBe(
			"[@\u200Beden_kanda](https://x.com/eden_kanda) にて",
		);
	});
	it("イベントカレンダー◱にいない、または SNS の分からない @name は misskey.io の人とみなす", () => {
		expect(misskeyShareText("かほ@03skybar28 と @nosns", mentions)).toBe(
			"かほ@03skybar28@misskey.io と @nosns@misskey.io",
		);
	});
	it("@name@host はそのまま", () => {
		expect(misskeyShareText("@taka@misskey.io", mentions)).toBe(
			"@taka@misskey.io",
		);
	});
});

describe("xShareText", () => {
	const mentions = [
		{ handle: "hitalin", x: "hitalin_x", fediverse: "@taka@yami.ski" },
		{ handle: "nosns", x: null, fediverse: null },
	];
	it("イベントカレンダー◱にいて X を出している人は、X の ID に置き換える", () => {
		expect(xShareText("しょぼい朝カフェ by @Hitalin", mentions)).toBe(
			"しょぼい朝カフェ by @hitalin_x",
		);
	});
	it("イベントカレンダー◱にいない、X を出していない、@name@host はそのまま", () => {
		expect(
			xShareText("かほ@03skybar28 @nosns @hitalin@yami.ski", mentions),
		).toBe("かほ@03skybar28 @nosns @hitalin@yami.ski");
	});
});

describe("mentionParts", () => {
	const mentions = [{ handle: "taka", x: null, fediverse: null }];
	it("イベントカレンダー◱にいる @name はその人のページへ、いなければ X へ", () => {
		expect(mentionParts("語る(@Taka と かほ@03skybar28 )", mentions)).toEqual([
			{ text: "語る(", href: null },
			{ text: "@Taka", href: "/@taka" },
			{ text: " と かほ", href: null },
			{ text: "@03skybar28", href: "https://x.com/03skybar28" },
			{ text: " )", href: null },
		]);
	});
	it("@name@host や X の ID の形でないものはリンクにしない", () => {
		expect(mentionParts("@taka@yami.ski @too_long_for_x_id_ @a-b", [])).toEqual(
			[{ text: "@taka@yami.ski @too_long_for_x_id_ @a-b", href: null }],
		);
	});
});

describe("addMentions", () => {
	const mentions = [
		{ handle: "taro", x: "taro_x", fediverse: "@taro@misskey.io" },
		{ handle: "hana", x: null, fediverse: null },
	];
	it("主催のアカウントを、文の末尾の行に足す", () => {
		expect(addMentions("会\n日時", ["taro"], mentions, "x")).toBe(
			"会\n日時\n@taro_x",
		);
		expect(addMentions("会", ["taro"], mentions, "fediverse")).toBe(
			"会\n@taro@misskey.io",
		);
	});
	it("その先にアカウントを出していない人は足さない（別人に届かないように）", () => {
		expect(addMentions("会", ["hana", "nobody"], mentions, "x")).toBe("会");
	});
	it("もう文に書いてあるアカウントは重ねない", () => {
		expect(addMentions("会 by @Taro_X", ["taro"], mentions, "x")).toBe(
			"会 by @Taro_X",
		);
	});
});

describe("xQuoteUrl", () => {
	it("X のポストなら、余計な指定を落とした URL を返す", () => {
		expect(xQuoteUrl("https://twitter.com/taro_x/status/123?s=20")).toBe(
			"https://twitter.com/taro_x/status/123",
		);
	});
	it("X のポストでなければ null", () => {
		expect(xQuoteUrl("https://x.com/taro_x")).toBeNull();
		expect(xQuoteUrl("https://misskey.io/notes/abcdefgh12")).toBeNull();
		expect(xQuoteUrl(null)).toBeNull();
	});
});
