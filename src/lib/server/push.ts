// Web Push（ブラウザの通知）を Worker から送る。本文の暗号化は RFC 8291（aes128gcm）、送り主の証明は VAPID（RFC 8292）。
// どちらも Web Crypto だけで足りるので、ライブラリは入れない。

export type PushTarget = { endpoint: string; p256dh: string; auth: string };

export type Vapid = {
	// 65 バイトの公開鍵と 32 バイトの秘密鍵（どちらも base64url）
	publicKey: string;
	privateKey: string;
	// 配り先が困ったときの連絡先（https か mailto の URL）
	subject: string;
};

const encoder = new TextEncoder();

export function toBase64Url(bytes: Uint8Array): string {
	return btoa(String.fromCharCode(...bytes))
		.replaceAll("+", "-")
		.replaceAll("/", "_")
		.replace(/=+$/, "");
}

export function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
	return Uint8Array.from(
		atob(text.replaceAll("-", "+").replaceAll("_", "/")),
		(c) => c.charCodeAt(0),
	);
}

// 通知の配り先（ブラウザの会社が動かしている push service）。宛先はブラウザが決めて利用者の端末から届くので、
// ここに無いホストへは送らない（好きな URL へ Worker から POST させない）
const PUSH_HOSTS = [
	// Chrome ほか Chromium 系、Android
	/^fcm\.googleapis\.com$/,
	// Firefox
	/^updates\.push\.services\.mozilla\.com$/,
	// Edge
	/^[a-z0-9-]+\.notify\.windows\.com$/,
	// Safari（macOS、ホーム画面に足した iOS）
	/^web\.push\.apple\.com$/,
];

export function isPushEndpoint(endpoint: string): boolean {
	if (!URL.canParse(endpoint)) return false;
	const url = new URL(endpoint);
	return (
		url.protocol === "https:" && PUSH_HOSTS.some((re) => re.test(url.hostname))
	);
}

function decoded(text: unknown, length: number): Uint8Array | null {
	if (typeof text !== "string" || !/^[\w-]+=*$/.test(text)) return null;
	const bytes = fromBase64Url(text);
	return bytes.length === length ? bytes : null;
}

// ブラウザの PushSubscription.toJSON() を読む。形が違うもの、配り先でない宛先は null
export function parseSubscription(input: unknown): PushTarget | null {
	const { endpoint, keys } = (input ?? {}) as {
		endpoint?: unknown;
		keys?: { p256dh?: unknown; auth?: unknown };
	};
	if (typeof endpoint !== "string" || endpoint.length > 2000) return null;
	if (!isPushEndpoint(endpoint)) return null;
	const p256dh = decoded(keys?.p256dh, 65);
	const auth = decoded(keys?.auth, 16);
	if (p256dh?.[0] !== 4 || !auth) return null;
	return { endpoint, p256dh: toBase64Url(p256dh), auth: toBase64Url(auth) };
}

async function hkdf(
	secret: Uint8Array<ArrayBuffer>,
	salt: Uint8Array<ArrayBuffer>,
	info: Uint8Array<ArrayBuffer>,
	bytes: number,
): Promise<Uint8Array<ArrayBuffer>> {
	const key = await crypto.subtle.importKey("raw", secret, "HKDF", false, [
		"deriveBits",
	]);
	return new Uint8Array(
		await crypto.subtle.deriveBits(
			{ name: "HKDF", hash: "SHA-256", salt, info },
			key,
			bytes * 8,
		),
	);
}

const concat = (...parts: Uint8Array[]) => {
	const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
	let at = 0;
	for (const p of parts) {
		out.set(p, at);
		at += p.length;
	}
	return out;
};

// 本文を、その端末だけが開ける形にする（RFC 8291）。返すのは POST の本文そのもの。
// fixed は試験用（RFC の例と突き合わせる）。ふだんは塩も送り側の鍵も毎回作る
export async function encryptPush(
	plain: Uint8Array,
	target: Pick<PushTarget, "p256dh" | "auth">,
	fixed?: { salt: Uint8Array<ArrayBuffer>; keys: CryptoKeyPair },
): Promise<Uint8Array<ArrayBuffer>> {
	const curve = { name: "ECDH", namedCurve: "P-256" };
	const receiverPublic = fromBase64Url(target.p256dh);
	const keys =
		fixed?.keys ??
		(await crypto.subtle.generateKey(curve, true, ["deriveBits"]));
	const salt = fixed?.salt ?? crypto.getRandomValues(new Uint8Array(16));
	const senderPublic = new Uint8Array(
		await crypto.subtle.exportKey("raw", keys.publicKey),
	);
	const shared = new Uint8Array(
		await crypto.subtle.deriveBits(
			{
				name: "ECDH",
				public: await crypto.subtle.importKey(
					"raw",
					receiverPublic,
					curve,
					false,
					[],
				),
			},
			keys.privateKey,
			256,
		),
	);
	const ikm = await hkdf(
		shared,
		fromBase64Url(target.auth),
		concat(encoder.encode("WebPush: info\0"), receiverPublic, senderPublic),
		32,
	);
	const cek = await hkdf(
		ikm,
		salt,
		encoder.encode("Content-Encoding: aes128gcm\0"),
		16,
	);
	const nonce = await hkdf(
		ikm,
		salt,
		encoder.encode("Content-Encoding: nonce\0"),
		12,
	);
	const sealed = await crypto.subtle.encrypt(
		{ name: "AES-GCM", iv: nonce },
		await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]),
		// 末尾の 2 は「これが最後の区切り」の印
		concat(plain, new Uint8Array([2])),
	);
	// 塩、区切りの大きさ（4096）、送り側の公開鍵の長さと中身、暗号文
	return concat(
		salt,
		new Uint8Array([0, 0, 16, 0, senderPublic.length]),
		senderPublic,
		new Uint8Array(sealed),
	);
}

// Authorization に書く VAPID の値。配り先のオリジンあての、12 時間だけ効く署名
export async function vapidHeader(
	endpoint: string,
	vapid: Vapid,
	now = new Date(),
): Promise<string> {
	const publicKey = fromBase64Url(vapid.publicKey);
	const key = await crypto.subtle.importKey(
		"jwk",
		{
			kty: "EC",
			crv: "P-256",
			x: toBase64Url(publicKey.subarray(1, 33)),
			y: toBase64Url(publicKey.subarray(33, 65)),
			d: vapid.privateKey,
		},
		{ name: "ECDSA", namedCurve: "P-256" },
		false,
		["sign"],
	);
	const part = (value: unknown) =>
		toBase64Url(encoder.encode(JSON.stringify(value)));
	const unsigned = `${part({ typ: "JWT", alg: "ES256" })}.${part({
		aud: new URL(endpoint).origin,
		exp: Math.floor(now.getTime() / 1000) + 12 * 3600,
		sub: vapid.subject,
	})}`;
	const signature = await crypto.subtle.sign(
		{ name: "ECDSA", hash: "SHA-256" },
		key,
		encoder.encode(unsigned),
	);
	return `vapid t=${unsigned}.${toBase64Url(new Uint8Array(signature))}, k=${vapid.publicKey}`;
}

// 1 台へ送る。gone は、その端末がもう受け取らない（通知を切った、ブラウザを消した）ので控えを消してよい
export async function sendPush(
	target: PushTarget,
	message: unknown,
	vapid: Vapid,
): Promise<"sent" | "gone" | "failed"> {
	if (!isPushEndpoint(target.endpoint)) return "gone";
	try {
		const res = await fetch(target.endpoint, {
			method: "POST",
			headers: {
				authorization: await vapidHeader(target.endpoint, vapid),
				"content-encoding": "aes128gcm",
				"content-type": "application/octet-stream",
				// 端末がつながらないあいだ、配り先が預かる時間（秒）。1 日たった知らせは届けない
				ttl: "86400",
			},
			body: await encryptPush(encoder.encode(JSON.stringify(message)), target),
			redirect: "manual",
			signal: AbortSignal.timeout(5000),
		});
		if (res.status === 404 || res.status === 410) return "gone";
		if (res.ok) return "sent";
		console.error(`push ${res.status}: ${(await res.text()).slice(0, 200)}`);
		return "failed";
	} catch (e) {
		console.error(`push: ${e}`);
		return "failed";
	}
}
