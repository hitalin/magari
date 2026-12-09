import { describe, expect, it } from "vitest";
import { postEmbed } from "./post-embed";

describe("postEmbed", () => {
	it("X のポストは、X の埋め込み用のページにする", () => {
		expect(
			postEmbed("https://x.com/naze6622/status/2118268509369323912?s=20"),
		).toEqual({
			kind: "x",
			src: "https://platform.twitter.com/embed/Tweet.html?id=2118268509369323912&dnt=true&lang=ja&theme=dark",
		});
		expect(postEmbed("https://mobile.twitter.com/jack/status/20")?.kind).toBe(
			"x",
		);
	});
	it("Misskey のノートは、そのサーバーの埋め込み用のページにする", () => {
		expect(postEmbed("https://misskey.design/notes/auka2cl1oeaf3x90")).toEqual({
			kind: "misskey",
			src: "https://misskey.design/embed/notes/auka2cl1oeaf3x90?colorMode=dark",
		});
	});
	it("ポストでない URL（プロフィール、ほかのサイト、http）は埋め込まない", () => {
		expect(postEmbed("https://x.com/wake_8p")).toBeNull();
		expect(postEmbed("https://peatix.com/event/5165378")).toBeNull();
		expect(postEmbed("https://misskey.design/@someone")).toBeNull();
		expect(
			postEmbed("http://misskey.design/notes/auka2cl1oeaf3x90"),
		).toBeNull();
		expect(postEmbed("https://x.com/a/status/1/../../../evil")).toBeNull();
		expect(postEmbed("javascript:alert(1)")).toBeNull();
		expect(postEmbed(null)).toBeNull();
	});
});
