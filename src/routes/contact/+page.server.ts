import { env } from "cloudflare:workers";
import { fail } from "@sveltejs/kit";
import { parseReportForm } from "#lib/report-form.ts";
import { claimMisskey, claimX } from "#lib/server/claim.ts";
import { createReport, notifyOperator } from "#lib/server/moderation.ts";
import type { Actions, PageServerLoad } from "./$types";

// 非公式ページの「引き取り」「取り下げ」リンクから来たときは、種別と対象を入れておく
export const load: PageServerLoad = ({ url }) => {
	const about = (url.searchParams.get("about") ?? "").slice(0, 200);
	const handle = /^@([A-Za-z0-9_]+)$/.exec(about)?.[1];
	return {
		// 種別を決めずに来た人（フッターの「連絡」など）は「その他」から
		kind: url.searchParams.get("kind") ?? "other",
		about,
		// 対象が、店のアカウントを控えてあるページなら、そのページを止める画面へじかに案内する。
		// 控えていないページ（""）は /takedown/{handle} がここへ送り返すので、店への案内を出さない。
		// 対象がページでなければ null（店のページの「取り下げ」から、とだけ書く）
		takedown: !handle
			? null
			: claimX(handle) || claimMisskey(handle)
				? `/takedown/${handle}`
				: "",
	};
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const form = await request.formData();
		const values = {
			kind: String(form.get("kind") ?? ""),
			about: String(form.get("about") ?? ""),
			name: String(form.get("name") ?? ""),
			contact: String(form.get("contact") ?? ""),
			body: String(form.get("body") ?? ""),
			website: String(form.get("website") ?? ""),
		};
		const parsed = parseReportForm(values);
		// bot（ハニーポットに入力あり）は送ったふりをして捨てる
		if (!parsed.ok && parsed.error === "bot") return { sent: true };
		if (!parsed.ok) return fail(400, { error: parsed.error, values });
		await createReport(locals.db, parsed.values);
		// 申し出にすぐ気づけるよう運営に知らせる（設定があれば）
		// REPORT_WEBHOOK_URL は任意の secret。型の生成（wrangler types、生成物は git に入れていない）には
		// 手元の .dev.vars に書いた変数しか出ないので、ここで型を付ける
		const { REPORT_WEBHOOK_URL } = env as { REPORT_WEBHOOK_URL?: string };
		await notifyOperator(REPORT_WEBHOOK_URL, env.PUBLIC_ORIGIN, parsed.values);
		return { sent: true };
	},
};
