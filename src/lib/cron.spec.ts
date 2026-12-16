import { describe, expect, it } from "vitest";
import { cronPaths } from "./cron";

describe("cronPaths", () => {
	it("毎時の回は、繰り返しの間と取り込み", () => {
		expect(cronPaths("15 * * * *", true)).toEqual([
			"/api/admin/series",
			"/api/admin/import",
		]);
		expect(cronPaths("15 * * * *", false)).toEqual(["/api/admin/series"]);
	});

	it("毎日 11:50（JST）の回は、きょうの会の投稿だけ", () => {
		expect(cronPaths(DIGEST_CRON, true)).toEqual(["/api/admin/digest"]);
		expect(cronPaths("55 2 * * *", true)).toEqual([
			"/api/admin/digest?channel=misskey",
		]);
	});
});

const DIGEST_CRON = "50 2 * * *";
