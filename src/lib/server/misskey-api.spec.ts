import { describe, expect, it } from "vitest";
import { misskeyApi, misskeyHost } from "./misskey-api";

const HOST = "misskey.io";
// 試験用の、意味のない値
const KEY = "dummy";

const json = (status: number, body: unknown) =>
	new Response(body === null ? null : JSON.stringify(body), {
		status,
		headers: { "content-type": "application/json" },
	});

function fake(respond: (req: Request) => Response | Promise<Response>) {
	const calls: Request[] = [];
	const api = misskeyApi(async (input, init) => {
		const req = new Request(input as string, init);
		calls.push(req);
		return respond(req);
	});
	return { api, calls };
}

describe("misskeyHost", () => {
	it("サーバーの名前だけを受ける（URL で入れても、名前にする）", () => {
		expect(misskeyHost("misskey.io")).toBe("misskey.io");
		expect(misskeyHost(" https://Misskey.io/@magari ")).toBe("misskey.io");
		for (const bad of ["", "localhost", "10.0.0.1", "a b.c", "misskey.io:8080"])
			expect(misskeyHost(bad)).toBeNull();
	});
});

describe("misskeyApi", () => {
	it("つないだアカウントの ID と、bot の印を読む", async () => {
		const { api, calls } = fake(() =>
			json(200, { username: "magari", isBot: true }),
		);
		expect(await api.me(HOST, KEY)).toEqual({
			username: "magari",
			isBot: true,
		});
		expect(calls[0].url).toBe("https://misskey.io/api/i");
		expect(calls[0].headers.get("authorization")).toBe(`Bearer ${KEY}`);
		// 名乗らない要求を 403 で断るサーバーがある（yami.ski など）
		expect(calls[0].headers.get("user-agent")).toMatch(/magari\.cc/);
		// 確かめられなかったときは、サーバーの答えを返す（原因を運営者が読めるように）
		expect(
			await fake(() =>
				json(403, { error: { code: "PERMISSION_DENIED" } }),
			).api.me(HOST, KEY),
		).toEqual({ error: 'HTTP 403 {"error":{"code":"PERMISSION_DENIED"}}' });
	});

	it("ノートを出して、ID を返す", async () => {
		const { api, calls } = fake(() => json(200, { createdNote: { id: "n1" } }));
		expect(await api.post(HOST, KEY, "本文")).toEqual({
			outcome: "sent",
			id: "n1",
		});
		expect(calls[0].url).toBe("https://misskey.io/api/notes/create");
		expect(await calls[0].json()).toEqual({
			text: "本文",
			visibility: "public",
		});
		// 見出しを渡すと、本文を畳んで出す
		await api.post(HOST, KEY, "本文", "見出し");
		expect(await calls[1].json()).toEqual({
			text: "本文",
			cw: "見出し",
			visibility: "public",
		});
	});

	it("4xx は出ていない、5xx と通信の失敗は出たか分からない", async () => {
		const no = fake(() => json(400, { error: { code: "X" } }));
		expect(await no.api.post(HOST, KEY, "a")).toEqual({
			outcome: "rejected",
			note: 'HTTP 400 {"error":{"code":"X"}}',
		});
		const down = fake(() => json(502, {}));
		expect((await down.api.post(HOST, KEY, "a")).outcome).toBe("unknown");
		const dead = fake(() => {
			throw new Error("timeout");
		});
		expect((await dead.api.post(HOST, KEY, "a")).outcome).toBe("unknown");
	});

	it("消せたら true。もう無いノートも消えたとみなす", async () => {
		const ok = fake(() => json(204, null));
		expect(await ok.api.remove(HOST, KEY, "n1")).toBe(true);
		expect(ok.calls[0].url).toBe("https://misskey.io/api/notes/delete");
		expect(await ok.calls[0].json()).toEqual({ noteId: "n1" });
		const gone = fake(() => json(400, { error: { code: "NO_SUCH_NOTE" } }));
		expect(await gone.api.remove(HOST, KEY, "n1")).toBe(true);
		const no = fake(() => json(403, { error: { code: "X" } }));
		expect(await no.api.remove(HOST, KEY, "n1")).toBe(false);
	});
});
