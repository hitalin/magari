import { postWebhook } from "../moderation.ts";

// 予定表が続けて読めないページを、運営に知らせる（URL が変わった、公開をやめた、など。気づくまで会が古いまま残る）。
// 1 度の失敗は相手の不調かもしれないので、続けて ALERT_AFTER 回（毎時なので 3 時間）で知らせ、あとは 1 日ごと
export const ALERT_AFTER = 3;
const ALERT_EVERY = 24;

export const shouldAlert = (fails: number): boolean =>
	fails >= ALERT_AFTER && (fails - ALERT_AFTER) % ALERT_EVERY === 0;

// 連絡の知らせと同じ Webhook（Discord / Slack）へ。送るのはページと回数だけ
export async function alertCalendar(
	webhookUrl: string | undefined,
	origin: string,
	handle: string,
	fails: number,
): Promise<void> {
	await postWebhook(
		webhookUrl,
		`イベントカレンダー◱の取り込み: @${handle} の予定表が、続けて ${fails} 回読めません\n${origin}/@${handle}`,
	);
}
