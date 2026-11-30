import { describe, expect, it } from "vitest";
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
});
