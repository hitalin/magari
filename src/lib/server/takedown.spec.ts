import { describe, expect, it } from "vitest";
import { canClose } from "./takedown";

const open = { hiddenAt: null, closedBySelf: null };
const hidden = new Date();

describe("canClose", () => {
	it("出ているページは、非公開にも取り下げにもできる。戻すものは無い", () => {
		expect(canClose(open, "private")).toBe(true);
		expect(canClose(open, "withdraw")).toBe(true);
		expect(canClose(open, "reopen")).toBe(false);
	});
	it("自分で非公開にしたページは、戻せて、取り下げにも進める", () => {
		const mine = { hiddenAt: hidden, closedBySelf: "private" as const };
		expect(canClose(mine, "reopen")).toBe(true);
		expect(canClose(mine, "withdraw")).toBe(true);
		expect(canClose(mine, "private")).toBe(false);
	});
	it("自分で取り下げたページは、戻せる", () => {
		const mine = { hiddenAt: hidden, closedBySelf: "withdrawn" as const };
		expect(canClose(mine, "reopen")).toBe(true);
		expect(canClose(mine, "withdraw")).toBe(false);
		expect(canClose(mine, "private")).toBe(false);
	});
	it("運営が非表示にしたページは、ここからは動かせない", () => {
		const byOperator = { hiddenAt: hidden, closedBySelf: null };
		expect(canClose(byOperator, "private")).toBe(false);
		expect(canClose(byOperator, "withdraw")).toBe(false);
		expect(canClose(byOperator, "reopen")).toBe(false);
	});
});
