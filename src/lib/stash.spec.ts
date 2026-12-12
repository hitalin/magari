import { describe, expect, it } from "vitest";
import { fromStash, STASH_TTL_MS, toStash } from "./stash";

describe("toStash / fromStash", () => {
	it("フォームの中身を、画像ごと持ち越す", () => {
		const form = new FormData();
		form.set("title", "カレーの会");
		form.append("flyer", new File(["x"], "flyer.png", { type: "image/png" }));
		const back = fromStash(toStash(form, 1000), 2000);
		expect(back?.get("title")).toBe("カレーの会");
		const file = back?.get("flyer");
		expect(file instanceof File && file.name).toBe("flyer.png");
	});
	it("選んでいない画像の欄（空のファイル）は持ち越さない", () => {
		const form = new FormData();
		form.append("flyer", new File([], ""));
		expect(fromStash(toStash(form, 0), 0)?.has("flyer")).toBe(false);
	});
	it("古い書きかけは使わない", () => {
		const stash = toStash(new FormData(), 1000);
		expect(fromStash(stash, 1000 + STASH_TTL_MS + 1)).toBeNull();
		expect(fromStash(undefined, 0)).toBeNull();
	});
});
