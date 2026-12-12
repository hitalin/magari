// ログインの前に書いたフォームを、ログインのあとまで端末に持っておく。
// 置き場は IndexedDB（画像のファイルも入る。サーバーには、ログインするまで何も送らない）。
// X や Misskey の許可画面から戻ったら、同じ中身をそのまま送る（guest.ts）

// 書きかけを使える時間。古いものを、あとで開いたときに勝手に送らない
export const STASH_TTL_MS = 30 * 60 * 1000;

export type Stash = { at: number; entries: [string, string | File][] };

export function toStash(form: FormData, now = Date.now()): Stash {
	return {
		at: now,
		// 選んでいない画像の欄は、空のファイルとして入っている
		entries: [...form.entries()].filter(
			([, v]) => typeof v === "string" || v.size > 0,
		),
	};
}

export function fromStash(
	stash: Stash | undefined,
	now = Date.now(),
): FormData | null {
	if (!stash || now - stash.at > STASH_TTL_MS) return null;
	const form = new FormData();
	for (const [name, value] of stash.entries) form.append(name, value);
	return form;
}

const STORE = "stash";

function store<T>(
	mode: IDBTransactionMode,
	run: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
	return new Promise((resolve, reject) => {
		const open = indexedDB.open("magari", 1);
		open.onupgradeneeded = () => open.result.createObjectStore(STORE);
		open.onerror = () => reject(open.error);
		open.onsuccess = () => {
			const db = open.result;
			const req = run(db.transaction(STORE, mode).objectStore(STORE));
			req.onsuccess = () => resolve(req.result);
			req.onerror = () => reject(req.error);
			req.transaction?.addEventListener("complete", () => db.close());
		};
	});
}

// key はページのパス（/new、/spaces/new）
export async function saveStash(key: string, form: FormData): Promise<void> {
	await store("readwrite", (s) => s.put(toStash(form), key));
}

// IndexedDB を使えないブラウザ（一部のプライベートモード）では、持ち越さない
export async function loadStash(key: string): Promise<FormData | null> {
	try {
		return fromStash(
			await store<Stash | undefined>("readonly", (s) => s.get(key)),
		);
	} catch {
		return null;
	}
}

export async function dropStash(key: string): Promise<void> {
	try {
		await store("readwrite", (s) => s.delete(key));
	} catch {
		// 残っても、時間が過ぎれば使わない
	}
}
