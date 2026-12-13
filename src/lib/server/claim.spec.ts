import { describe, expect, it } from "vitest";
import { claimMisskey, claimX, sameMisskey, sameX } from "./claim";

describe("claimX", () => {
	it("取り込み元のハコなら、運営が控えた店の X の ID を返す", () => {
		expect(claimX("eden_namba")).toBe("eden_namba");
	});
	it("取り込み元でないページは、控えた X の ID が無い", () => {
		expect(claimX("hitalin")).toBeNull();
	});
});

describe("sameX", () => {
	it("X の ID は大文字小文字を区別せずに比べる", () => {
		expect(sameX("EBE_Kyoto", "ebe_kyoto")).toBe(true);
	});
	it("違う ID は通さない", () => {
		expect(sameX("eden_namba", "eden_namba_")).toBe(false);
	});
	it("X から ID が取れなかったときは通さない", () => {
		expect(sameX("eden_namba", undefined)).toBe(false);
	});
});

describe("claimMisskey", () => {
	it("取り込み元の団体なら、運営が控えた公式の Misskey を返す", () => {
		expect(claimMisskey("misskey_bar")).toBe("Misskey_bar@misskey.io");
	});
	it("Misskey を控えていないページは null", () => {
		expect(claimMisskey("eden_namba")).toBeNull();
	});
});

describe("sameMisskey", () => {
	it("つないでいる Misskey のどれかが同じなら通す（大文字小文字は区別しない）", () => {
		expect(
			sameMisskey("Misskey_bar@misskey.io", [
				"someone@example.com",
				"misskey_bar@misskey.io",
			]),
		).toBe(true);
	});
	it("名前が同じでも、サーバーが違えば通さない", () => {
		expect(
			sameMisskey("Misskey_bar@misskey.io", ["misskey_bar@example.com"]),
		).toBe(false);
	});
	it("Misskey をつないでいなければ通さない", () => {
		expect(sameMisskey("Misskey_bar@misskey.io", [])).toBe(false);
	});
});
