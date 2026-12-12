import { describe, expect, it } from "vitest";
import { cardImagePath, cardKey, cardKeys, cardVersion } from "./card";

const base = {
	id: "abc123",
	title: "こーじろーさん",
	startsAt: "2026-11-09T08:00:00.000Z",
	endsAt: "2026-11-09T14:00:00.000Z",
	allDay: false,
	space: null,
	locationName: null,
	onlineUrl: null,
	hosts: [{ handle: "kojiro", name: "こーじろー", kind: "person" as const }],
	flyerUrl: null,
	flyerLook: null,
	status: "published" as const,
};

describe("cardVersion", () => {
	it("同じ会なら同じ版", () => {
		expect(cardVersion(base)).toBe(cardVersion({ ...base }));
		expect(cardVersion(base)).toMatch(/^[0-9a-z]+$/);
	});

	it("カードに出るものが変わると版も変わる", () => {
		const v = cardVersion(base);
		expect(cardVersion({ ...base, title: "別の題" })).not.toBe(v);
		expect(
			cardVersion({ ...base, startsAt: "2026-11-10T08:00:00.000Z" }),
		).not.toBe(v);
		expect(cardVersion({ ...base, endsAt: null })).not.toBe(v);
		expect(cardVersion({ ...base, allDay: true })).not.toBe(v);
		expect(cardVersion({ ...base, locationName: "神田" })).not.toBe(v);
		expect(
			cardVersion({ ...base, flyerUrl: "/i/flyers/abc123/x.png" }),
		).not.toBe(v);
		expect(
			cardVersion({
				...base,
				flyerLook: { variant: "danbo", color: "red" },
			}),
		).not.toBe(v);
		expect(cardVersion({ ...base, status: "cancelled" })).not.toBe(v);
		expect(
			cardVersion({
				...base,
				hosts: [{ handle: "kojiro", name: "改名", kind: "person" }],
			}),
		).not.toBe(v);
	});
});

describe("cardImagePath", () => {
	it("版を付けたパス（編集すると X が取り直す）", () => {
		expect(cardImagePath(base)).toBe(`/e/abc123/og.png?v=${cardVersion(base)}`);
	});
	it("フライヤーを中央に置いた版は、別の URL（Misskey などは画像の中央だけを切り出す）", () => {
		expect(cardImagePath(base, "center")).toBe(
			`/e/abc123/og.png?v=${cardVersion(base)}&shape=center`,
		);
	});
});

describe("cardKey", () => {
	it("形ごとに別の場所に置く", () => {
		expect(cardKey("abc123", "wide")).toBe("cards/abc123.png");
		expect(cardKey("abc123", "center")).toBe("cards/abc123-center.png");
	});

	it("会を消すときは、どの形のカードも消す", () => {
		expect(cardKeys(["abc123", "def456"])).toEqual([
			"cards/abc123.png",
			"cards/abc123-center.png",
			"cards/def456.png",
			"cards/def456-center.png",
		]);
		expect(cardKeys([])).toEqual([]);
	});
});
