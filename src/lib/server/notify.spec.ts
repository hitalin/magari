import { describe, expect, it } from "vitest";
import { openedSpace } from "./notify";

const open = {
	status: "published",
	visibility: "public",
	spaceActorId: "space1",
	hiddenAt: null,
} as const;

describe("openedSpace", () => {
	it("ハコを指して開けた間は、そのハコに知らせる", () => {
		expect(openedSpace(null, open)).toBe("space1");
	});
	it("下書きは知らせず、公開にしたときに知らせる", () => {
		expect(openedSpace(null, { ...open, status: "draft" })).toBeNull();
		expect(openedSpace({ ...open, status: "draft" }, open)).toBe("space1");
	});
	it("直しただけの間は、もう一度は知らせない", () => {
		expect(openedSpace(open, open)).toBeNull();
	});
	it("中止から戻した間は、新しい間ではないので知らせない", () => {
		expect(openedSpace({ ...open, status: "cancelled" }, open)).toBeNull();
	});
	it("別のハコへ移した間は、移った先に知らせる", () => {
		expect(openedSpace({ ...open, spaceActorId: "space0" }, open)).toBe(
			"space1",
		);
	});
	it("ハコのページに出ない間（URL 限定、ハコなし、非表示）は知らせない", () => {
		expect(openedSpace(null, { ...open, visibility: "unlisted" })).toBeNull();
		expect(openedSpace(null, { ...open, spaceActorId: null })).toBeNull();
		expect(openedSpace(null, { ...open, hiddenAt: new Date() })).toBeNull();
	});
	it("ページだけの間は、ハコのページに出るので知らせる", () => {
		expect(openedSpace(null, { ...open, visibility: "home" })).toBe("space1");
	});
});
