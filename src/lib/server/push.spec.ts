import { describe, expect, it } from "vitest";
import {
	encryptPush,
	fromBase64Url,
	isPushEndpoint,
	parseSubscription,
	toBase64Url,
	vapidHeader,
} from "./push";

const ecKey = (
	publicKey: string,
	privateKey: string | null,
	algorithm: "ECDH" | "ECDSA",
	usages: KeyUsage[],
) => {
	const raw = fromBase64Url(publicKey);
	return crypto.subtle.importKey(
		"jwk",
		{
			kty: "EC",
			crv: "P-256",
			x: toBase64Url(raw.subarray(1, 33)),
			y: toBase64Url(raw.subarray(33, 65)),
			...(privateKey ? { d: privateKey } : {}),
		},
		{ name: algorithm, namedCurve: "P-256" },
		true,
		usages,
	);
};

describe("encryptPush", () => {
	it("RFC 8291 の例（5 章と付録 A）と同じ本文になる", async () => {
		const senderPublic =
			"BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8";
		const body = await encryptPush(
			new TextEncoder().encode("When I grow up, I want to be a watermelon"),
			{
				p256dh:
					"BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
				auth: "BTBZMqHH6r4Tts7J_aSIgg",
			},
			{
				salt: fromBase64Url("DGv6ra1nlYgDCS1FRnbzlw"),
				keys: {
					publicKey: await ecKey(senderPublic, null, "ECDH", []),
					privateKey: await ecKey(
						senderPublic,
						"yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw",
						"ECDH",
						["deriveBits"],
					),
				},
			},
		);
		expect(toBase64Url(body)).toBe(
			"DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27ml" +
				"mlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPT" +
				"pK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN",
		);
	});
});

describe("vapidHeader", () => {
	it("送り先のオリジンあてに、公開鍵で確かめられる署名を付ける", async () => {
		const pair = await crypto.subtle.generateKey(
			{ name: "ECDSA", namedCurve: "P-256" },
			true,
			["sign", "verify"],
		);
		const publicKey = toBase64Url(
			new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey)),
		);
		const { d } = await crypto.subtle.exportKey("jwk", pair.privateKey);
		const header = await vapidHeader(
			"https://fcm.googleapis.com/fcm/send/abc",
			{
				publicKey,
				privateKey: d ?? "",
				subject: "https://magari.cc/contact",
			},
			new Date("2026-12-01T00:00:00Z"),
		);
		const [, token, key] = /^vapid t=([^,]+), k=(.+)$/.exec(header) ?? [];
		expect(key).toBe(publicKey);
		const [head, claims, signature] = token.split(".");
		expect(JSON.parse(new TextDecoder().decode(fromBase64Url(claims)))).toEqual(
			{
				aud: "https://fcm.googleapis.com",
				exp: Date.parse("2026-12-01T12:00:00Z") / 1000,
				sub: "https://magari.cc/contact",
			},
		);
		expect(
			await crypto.subtle.verify(
				{ name: "ECDSA", hash: "SHA-256" },
				pair.publicKey,
				fromBase64Url(signature),
				new TextEncoder().encode(`${head}.${claims}`),
			),
		).toBe(true);
	});
});

describe("isPushEndpoint", () => {
	it("ブラウザの通知の配り先（Chrome・Firefox・Edge・Safari）は通す", () => {
		for (const url of [
			"https://fcm.googleapis.com/fcm/send/abc",
			"https://updates.push.services.mozilla.com/wpush/v2/abc",
			"https://wns2-pn1p.notify.windows.com/w/?token=abc",
			"https://web.push.apple.com/abc",
		])
			expect(isPushEndpoint(url)).toBe(true);
	});
	it("それ以外の宛先には送らない", () => {
		for (const url of [
			"https://example.com/push",
			"http://fcm.googleapis.com/fcm/send/abc",
			"https://fcm.googleapis.com.example.com/fcm/send/abc",
			"https://notify.windows.com.example.com/",
			"なにか",
		])
			expect(isPushEndpoint(url)).toBe(false);
	});
});

describe("parseSubscription", () => {
	const ok = {
		endpoint: "https://fcm.googleapis.com/fcm/send/abc",
		keys: {
			p256dh:
				"BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
			auth: "BTBZMqHH6r4Tts7J_aSIgg",
		},
	};
	it("ブラウザが返した形（PushSubscription.toJSON）を読む", () => {
		expect(parseSubscription(ok)).toEqual({
			endpoint: ok.endpoint,
			p256dh: ok.keys.p256dh,
			auth: ok.keys.auth,
		});
	});
	it("鍵の長さが違うもの、宛先が配り先でないものは読まない", () => {
		expect(
			parseSubscription({ ...ok, keys: { ...ok.keys, auth: "AAAA" } }),
		).toBeNull();
		expect(
			parseSubscription({ ...ok, keys: { ...ok.keys, p256dh: "AAAA" } }),
		).toBeNull();
		expect(
			parseSubscription({ ...ok, endpoint: "https://example.com/" }),
		).toBeNull();
		expect(parseSubscription(null)).toBeNull();
	});
});
