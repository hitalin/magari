import { describe, expect, it } from "vitest";
import { eventClaimX } from "./event-claim";

const imported = (url: string | null) => ({
	source: "eden-namba/main",
	url,
	hosts: [],
});

describe("eventClaimX", () => {
	it("告知が X のプロフィールなら、その ID で引き取れる", () => {
		expect(eventClaimX(imported("https://x.com/wake_8p"))).toBe("wake_8p");
	});
	it("告知が X のポストなら、書いた人の ID で引き取れる", () => {
		expect(
			eventClaimX(
				imported("https://twitter.com/naze6622/status/2118268509369323912"),
			),
		).toBe("naze6622");
	});
	it("共有で付いた ?s=20 や www. は読み飛ばす", () => {
		expect(eventClaimX(imported("https://www.x.com/sokyokusho_san?s=20"))).toBe(
			"sokyokusho_san",
		);
	});
	it("X のアカウントでない URL（/i/…、/search、ほかのサイト）は引き取れない", () => {
		expect(eventClaimX(imported("https://x.com/i/events/123"))).toBeNull();
		expect(eventClaimX(imported("https://x.com/search?q=bar"))).toBeNull();
		expect(
			eventClaimX(imported("https://peatix.com/event/5165378")),
		).toBeNull();
		expect(eventClaimX(imported("https://x.com.example.com/a"))).toBeNull();
		expect(eventClaimX(imported(null))).toBeNull();
	});
	it("写した会でなければ引き取れない（本人が載せた会、手で載せた会）", () => {
		expect(
			eventClaimX({ source: null, url: "https://x.com/wake_8p", hosts: [] }),
		).toBeNull();
		expect(
			eventClaimX({
				source: "eden-namba/manual",
				url: "https://x.com/wake_8p",
				hosts: [],
			}),
		).toBeNull();
	});
	it("もう主催のいる会は引き取れない", () => {
		expect(
			eventClaimX({ ...imported("https://x.com/wake_8p"), hosts: [{}] }),
		).toBeNull();
	});
});
