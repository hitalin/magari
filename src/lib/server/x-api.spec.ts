import { describe, expect, it } from "vitest";
import { authorizeUrl, readBalance, xApi } from "./x-api";

const json = (status: number, body: unknown) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { "content-type": "application/json" },
	});

// 偽の X。呼ばれた要求を控えて、決めた応答を返す
function fake(respond: (req: Request) => Response | Promise<Response>) {
	const calls: Request[] = [];
	const api = xApi(async (input, init) => {
		const req = new Request(input as string, init);
		calls.push(req);
		return respond(req);
	});
	return { api, calls };
}

describe("authorizeUrl", () => {
	it("許可の画面の URL に、PKCE と要る権限を入れる", () => {
		const url = new URL(
			authorizeUrl({
				clientId: "cid",
				redirectUri: "https://magari.cc/admin/bot/x",
				state: "st",
				challenge: "ch",
			}),
		);
		expect(url.origin + url.pathname).toBe("https://x.com/i/oauth2/authorize");
		expect(Object.fromEntries(url.searchParams)).toEqual({
			response_type: "code",
			client_id: "cid",
			redirect_uri: "https://magari.cc/admin/bot/x",
			scope: "tweet.read tweet.write users.read media offline.access",
			state: "st",
			code_challenge: "ch",
			code_challenge_method: "S256",
		});
	});
});

describe("post", () => {
	it("201 なら、投稿の ID と本文を返す", async () => {
		const { api, calls } = fake(() =>
			json(201, { data: { id: "123", text: "本文" } }),
		);
		expect(await api.post("tok", "本文", ["m1"])).toEqual({
			outcome: "sent",
			id: "123",
			text: "本文",
		});
		expect(calls[0].url).toBe("https://api.x.com/2/tweets");
		expect(calls[0].headers.get("authorization")).toBe("Bearer tok");
		expect(await calls[0].json()).toEqual({
			text: "本文",
			media: { media_ids: ["m1"] },
		});
	});

	it("続きの本は、前の本への返信にする", async () => {
		const { api, calls } = fake(() =>
			json(201, { data: { id: "2", text: "a" } }),
		);
		await api.post("tok", "a", [], "1");
		expect(await calls[0].json()).toEqual({
			text: "a",
			reply: { in_reply_to_tweet_id: "1" },
		});
	});

	it("画像が無ければ media を付けない", async () => {
		const { api, calls } = fake(() =>
			json(201, { data: { id: "1", text: "a" } }),
		);
		await api.post("tok", "a", []);
		expect(await calls[0].json()).toEqual({ text: "a" });
	});

	it("4xx は、投稿されていないと分かる", async () => {
		for (const status of [403, 429]) {
			const { api } = fake(() => json(status, { detail: "no" }));
			expect(await api.post("tok", "a", [])).toEqual({
				outcome: "rejected",
				note: `HTTP ${status} {"detail":"no"}`,
			});
		}
	});

	it("5xx と通信の失敗は、投稿されたか分からない", async () => {
		const down = fake(() => json(500, {}));
		expect((await down.api.post("tok", "a", [])).outcome).toBe("unknown");
		const dead = fake(() => {
			throw new Error("timeout");
		});
		expect(await dead.api.post("tok", "a", [])).toEqual({
			outcome: "unknown",
			note: "Error: timeout",
		});
	});

	it("201 でも ID が読めなければ、分からないとする", async () => {
		const { api } = fake(() => json(201, { ok: true }));
		expect((await api.post("tok", "a", [])).outcome).toBe("unknown");
	});
});

describe("upload", () => {
	it("画像を上げて、メディアの ID を返す", async () => {
		const { api, calls } = fake(() => json(200, { data: { id: "m9" } }));
		expect(
			await api.upload("tok", new Blob(["x"], { type: "image/jpeg" })),
		).toBe("m9");
		expect(calls[0].url).toBe("https://api.x.com/2/media/upload");
		const form = await calls[0].formData();
		expect(form.get("media_category")).toBe("tweet_image");
		expect(form.get("media")).toBeInstanceOf(Blob);
	});

	it("上げられなければ null（画像なしで投稿する）", async () => {
		const { api } = fake(() => json(403, {}));
		expect(await api.upload("tok", new Blob(["x"]))).toBeNull();
		const dead = fake(() => {
			throw new Error("x");
		});
		expect(await dead.api.upload("tok", new Blob(["x"]))).toBeNull();
	});
});

describe("remove", () => {
	it("消せたら true。もう無い投稿（404）も消えたとみなす", async () => {
		const ok = fake(() => json(200, { data: { deleted: true } }));
		expect(await ok.api.remove("tok", "123")).toBe(true);
		expect(ok.calls[0].method).toBe("DELETE");
		expect(ok.calls[0].url).toBe("https://api.x.com/2/tweets/123");
		expect(await fake(() => json(404, {})).api.remove("tok", "1")).toBe(true);
		expect(await fake(() => json(401, {})).api.remove("tok", "1")).toBe(false);
	});
});

describe("トークン", () => {
	const creds = { clientId: "cid", clientSecret: "sec" };

	it("許可のコードを、Basic 認証でトークンに替える", async () => {
		const { api, calls } = fake(() =>
			json(200, { access_token: "a", refresh_token: "r", expires_in: 7200 }),
		);
		expect(
			await api.exchange(creds, {
				code: "c",
				verifier: "v",
				redirectUri: "https://magari.cc/admin/bot/x",
			}),
		).toEqual({ accessToken: "a", refreshToken: "r", expiresIn: 7200 });
		expect(calls[0].url).toBe("https://api.x.com/2/oauth2/token");
		expect(calls[0].headers.get("authorization")).toBe(
			`Basic ${btoa("cid:sec")}`,
		);
		expect(
			Object.fromEntries(new URLSearchParams(await calls[0].text())),
		).toEqual({
			grant_type: "authorization_code",
			code: "c",
			code_verifier: "v",
			redirect_uri: "https://magari.cc/admin/bot/x",
		});
	});

	it("更新が断られたら（400）rejected、通信の失敗は unknown", async () => {
		const no = fake(() => json(400, { error: "invalid_request" }));
		expect(await no.api.refresh(creds, "old")).toEqual({
			outcome: "rejected",
			note: 'HTTP 400 {"error":"invalid_request"}',
		});
		const down = fake(() => json(503, {}));
		expect((await down.api.refresh(creds, "old")).outcome).toBe("unknown");
	});

	it("更新できたら、新しいトークンを返す", async () => {
		const { api } = fake(() =>
			json(200, { access_token: "a2", refresh_token: "r2", expires_in: 7200 }),
		);
		expect(await api.refresh(creds, "old")).toEqual({
			outcome: "ok",
			accessToken: "a2",
			refreshToken: "r2",
			expiresIn: 7200,
		});
	});

	it("つないだアカウントの ID を読む", async () => {
		const { api } = fake(() => json(200, { data: { username: "magari_cc" } }));
		expect(await api.me("tok")).toBe("magari_cc");
		expect(await fake(() => json(401, {})).api.me("tok")).toBeNull();
	});
});

describe("残高", () => {
	it("数が読めたときだけ、残高とする", () => {
		expect(readBalance({ data: { total_balance: 38.25 } })).toBe(38.25);
		expect(readBalance({ total_balance: "12.5" })).toBe(12.5);
		expect(readBalance({ total_balance: 0 })).toBe(0);
		for (const body of [null, {}, { total_balance: "" }, { data: "x" }, []])
			expect(readBalance(body)).toBeNull();
	});

	it("読めなければ null（401 でも、通信の失敗でも）", async () => {
		const ok = fake(() => json(200, { data: { total_balance: 40 } }));
		expect(await ok.api.credits("app")).toBe(40);
		expect(ok.calls[0].url).toBe("https://api.x.com/2/usage/credits");
		expect(await fake(() => json(403, {})).api.credits("app")).toBeNull();
		const dead = fake(() => {
			throw new Error("x");
		});
		expect(await dead.api.credits("app")).toBeNull();
	});
});
