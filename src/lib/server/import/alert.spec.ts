import { describe, expect, it } from "vitest";
import { shouldAlert } from "./alert";

describe("shouldAlert", () => {
	it("続けて 3 回読めなかったときと、そのあと 1 日ごとに知らせる", () => {
		expect([1, 2, 3, 4, 26, 27, 28, 51].map(shouldAlert)).toEqual([
			false,
			false,
			true,
			false,
			false,
			true,
			false,
			true,
		]);
	});
});
