import { describe, expect, it } from "vitest";
import { parseCalendarInput } from "./calendar-url";

const ICAL =
	"https://calendar.google.com/calendar/ical/abc123%40group.calendar.google.com/public/basic.ics";

describe("parseCalendarInput", () => {
	it("Google カレンダーの公開 iCal の URL はそのまま", () => {
		expect(parseCalendarInput(ICAL)).toBe(ICAL);
	});

	it("Google カレンダーの ID だけでも読む", () => {
		expect(parseCalendarInput(" abc123@group.calendar.google.com ")).toBe(ICAL);
		expect(parseCalendarInput("mise@gmail.com")).toBe(
			"https://calendar.google.com/calendar/ical/mise%40gmail.com/public/basic.ics",
		);
	});

	it("埋め込みの URL（src=）を iCal に読み替える", () => {
		expect(
			parseCalendarInput(
				"https://calendar.google.com/calendar/embed?src=abc123%40group.calendar.google.com&ctz=Asia%2FTokyo",
			),
		).toBe(ICAL);
	});

	it("埋め込みコード（iframe）を貼られても読む", () => {
		expect(
			parseCalendarInput(
				'<iframe src="https://calendar.google.com/calendar/embed?src=abc123%40group.calendar.google.com&amp;ctz=Asia%2FTokyo" style="border: 0" width="800"></iframe>',
			),
		).toBe(ICAL);
	});

	it("共有リンク（cid=）は base64 でも、ID のままでも読む", () => {
		const cid = btoa("abc123@group.calendar.google.com").replace(/=+$/, "");
		expect(
			parseCalendarInput(`https://calendar.google.com/calendar/u/0?cid=${cid}`),
		).toBe(ICAL);
		expect(
			parseCalendarInput(
				"https://calendar.google.com/calendar?cid=abc123@group.calendar.google.com",
			),
		).toBe(ICAL);
	});

	it("Google カレンダーでも、予定表を指していない URL は読まない", () => {
		expect(
			parseCalendarInput("https://calendar.google.com/calendar/u/0/r"),
		).toBeNull();
	});

	it("webcal:// は https:// にする", () => {
		expect(
			parseCalendarInput("webcal://p12-caldav.icloud.com/published/2/xyz"),
		).toBe("https://p12-caldav.icloud.com/published/2/xyz");
	});

	it("ほかの iCal とフリカレの URL はそのまま", () => {
		expect(parseCalendarInput("https://example.com/cal/events.ics")).toBe(
			"https://example.com/cal/events.ics",
		);
		expect(parseCalendarInput("https://freecalend.com/open/mem317765")).toBe(
			"https://freecalend.com/open/mem317765",
		);
	});

	it("https でないもの、URL でないもの、長すぎるものは読まない", () => {
		expect(parseCalendarInput("http://example.com/a.ics")).toBeNull();
		expect(parseCalendarInput("うちの予定表")).toBeNull();
		expect(parseCalendarInput("")).toBeNull();
		expect(
			parseCalendarInput(`https://example.com/${"a".repeat(500)}`),
		).toBeNull();
	});
});
