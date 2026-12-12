// ログインの前に書いたフォームを、ログインから戻ったところで送る（置き場は stash.ts）
import { applyAction, deserialize } from "$app/forms";
import { dropStash, loadStash } from "./stash";

// 持っておいた中身があれば action へ送り、結果（転送か、エラーつきのフォーム）を画面に反映する。
// 送ったら、その中身（送り直しの画面で、選んでいた画像を戻すため）と、通ったかを返す。無ければ null
export async function resumeStash(
	key: string,
	action: string,
): Promise<{ form: FormData; done: boolean } | null> {
	const form = await loadStash(key);
	if (!form) return null;
	const res = await fetch(action, {
		method: "POST",
		body: form,
		headers: { "x-sveltekit-action": "true" },
	});
	const result = deserialize(await res.text());
	// 通ったら捨てる。通らなかったら、打ち直すあいだは持っておく
	const done = result.type === "redirect" || result.type === "success";
	if (done) await dropStash(key);
	await applyAction(result);
	return { form, done };
}
