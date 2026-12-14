import { describe, expect, it } from "vitest";
import { announceState, isHostX, judgeAnnounce, optedOut } from "./announce";

const event = {
	title: "漢検忘年会（昼）",
	description: "主催：澪 @mio_myullkkr",
	url: "https://x.com/mio_myullkkr",
	// JST 2026-12-26
	startsAt: new Date("2026-12-26T04:00:00Z"),
	spaceX: "EBE_Nippori",
	spaceMisskey: null,
};
const post = (over: object = {}) => ({
	author: "mio_myullkkr",
	text: "12/26(土) 13-17時\nエデン日暮里",
	quoted: null,
	image: null,
	sensitive: false,
	...over,
});

describe("judgeAnnounce", () => {
	it("主催のポストで、日付か題が合っていれば、そのまま載せる", () => {
		expect(judgeAnnounce(event, post())).toBe("accept");
		expect(
			judgeAnnounce(
				event,
				post({ author: "MIO_myullkkr", text: "12月26日やります" }),
			),
		).toBe("accept");
		expect(
			judgeAnnounce(
				{
					...event,
					title: "アークナイツを語ろうバー(えい@pink_no_shell)",
					description: null,
					url: null,
				},
				post({
					author: "pink_no_shell",
					text: "「アークナイツを語ろうバー」やります！",
				}),
			),
		).toBe("accept");
	});
	it("ハコのアカウントのポストも、合っていれば載せる", () => {
		expect(
			judgeAnnounce(
				event,
				post({ author: "ebe_nippori", text: "26日は漢検忘年会！" }),
			),
		).toBe("accept");
	});
	it("引用した先に日付や題があれば、合っているとみなす", () => {
		expect(
			judgeAnnounce(
				event,
				post({
					text: "来週はこれ！",
					quoted: {
						author: "EBE_Nippori",
						text: "12/26(土) 漢検忘年会／@mio_myullkkr",
					},
				}),
			),
		).toBe("accept");
	});
	it("主催でもハコでもない人のポストは、確かめられなかったものとする", () => {
		expect(judgeAnnounce(event, post({ author: "stranger" }))).toBe(
			"unverified",
		);
		expect(judgeAnnounce(event, post({ author: null }))).toBe("unverified");
	});
	it("主催のポストでも、この会のことと分からなければ、確かめられなかったものとする", () => {
		expect(
			judgeAnnounce(event, post({ text: "今日のごはん。12/2 に食べた" })),
		).toBe("unverified");
		// 126 日や 1/26 を、26 日と読まない
		expect(judgeAnnounce(event, post({ text: "1/26 に別の会をします" }))).toBe(
			"unverified",
		);
	});
	it("閲覧注意のポストは受け取らない", () => {
		expect(judgeAnnounce(event, post({ sensitive: true }))).toBe("reject");
	});
	it("ログイン中の主催本人が知らせたポストは、日付や題が無くても載せる。閲覧注意は載せない", () => {
		const other = post({ author: "stranger", text: "来てね" });
		expect(judgeAnnounce(event, other, true)).toBe("accept");
		expect(judgeAnnounce(event, post({ sensitive: true }), true)).toBe(
			"reject",
		);
	});
});

describe("isHostX", () => {
	it("予定表の告知の X のアカウントか、題・説明に書かれた X の ID なら主催", () => {
		expect(isHostX(event, "MIO_myullkkr")).toBe(true);
		expect(
			isHostX(
				{
					...event,
					url: null,
					description: null,
					title: "会(澪@mio_myullkkr)",
				},
				"mio_myullkkr",
			),
		).toBe(true);
	});
	it("ハコのアカウントやほかの人、X をつないでいない人は主催ではない", () => {
		expect(isHostX(event, "EBE_Nippori")).toBe(false);
		expect(isHostX(event, "stranger")).toBe(false);
		expect(isHostX(event, null)).toBe(false);
	});
});

describe("announceState", () => {
	const ev = {
		url: "https://x.com/mio_myullkkr",
		urlOverride: null,
		urlUnverified: false,
		urlRemovals: 0,
	};
	const postUrl = "https://x.com/mio_myullkkr/status/1";
	it("告知がまだポストでなければ、誰でも載せられる", () => {
		expect(announceState(ev, false)).toBe("open");
		expect(announceState({ ...ev, url: null }, false)).toBe("open");
	});
	it("もうポストが載っている会と、差し替えてある会は、受け付けない", () => {
		expect(announceState({ ...ev, url: postUrl }, false)).toBe("closed");
		expect(announceState({ ...ev, urlOverride: postUrl }, false)).toBe(
			"closed",
		);
	});
	it("確かめられていないポストが載っている会は、外すか、確かめられたポストで置き換えられる", () => {
		expect(
			announceState(
				{ ...ev, urlOverride: postUrl, urlUnverified: true },
				false,
			),
		).toBe("unverified");
	});
	it("3 回外された会は、もう受け付けない", () => {
		expect(announceState({ ...ev, urlRemovals: 3 }, false)).toBe("closed");
		expect(
			announceState(
				{ ...ev, urlOverride: postUrl, urlUnverified: true, urlRemovals: 3 },
				false,
			),
		).toBe("closed");
	});
	it("主催本人は、どの会でも替えられる", () => {
		expect(
			announceState({ ...ev, urlOverride: postUrl, urlRemovals: 3 }, true),
		).toBe("open");
	});
});

describe("optedOut", () => {
	it("載せないと決めた X の ID が、題・説明・告知のアカウントにある会", () => {
		const out = new Set(["mio_myullkkr"]);
		expect(optedOut(event, out)).toBe(true);
		expect(
			optedOut(
				{ title: "会(澪@MIO_myullkkr)", description: null, url: null },
				out,
			),
		).toBe(true);
		expect(
			optedOut(
				{ title: "会", url: "https://x.com/mio_myullkkr/status/1" },
				out,
			),
		).toBe(true);
	});
	it("ほかの人の会と、名前が似ているだけの会は、そのまま", () => {
		const out = new Set(["mio"]);
		expect(optedOut(event, out)).toBe(false);
		expect(optedOut(event, new Set())).toBe(false);
	});
});
