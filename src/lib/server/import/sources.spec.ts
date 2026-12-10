import { describe, expect, it } from "vitest";
import { ADDRESS_HIDDEN, fullAddress } from "../../area";
import { parsePlan } from "../../floor-plan";
import { SOURCES } from "./sources";

describe("SOURCES", () => {
	it("控えた間取りは、どれも記法として読める", () => {
		const plans = SOURCES.flatMap((s) =>
			s.actor.floorPlan ? [parsePlan(s.actor.floorPlan)] : [],
		);
		expect(plans.length).toBeGreaterThan(0);
		for (const p of plans) expect(p).toMatchObject({ ok: true });
	});

	it("控えた住所は、エリアの都道府県から書くか、非公開", () => {
		const withAddress = SOURCES.filter((s) => s.actor.address);
		expect(withAddress.length).toBeGreaterThan(0);
		for (const s of withAddress) {
			const a = s.actor.address as string;
			if (a !== ADDRESS_HIDDEN) expect(a.startsWith(s.area ?? "")).toBe(true);
		}
	});
});

describe("fullAddress", () => {
	it("非公開の住所は、地図に渡す住所にしない", () => {
		expect(fullAddress("大阪", ADDRESS_HIDDEN)).toBeNull();
	});
});
