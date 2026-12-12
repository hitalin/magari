// 共有したときのカード画像。会ごとに 1200×630 の画像を /e/{id}/og.png が作る。
// X には wide（twitter:image）、ほかには center（og:image）を渡す
import { formatWhen } from "./date";
import { hash } from "./flyer";
import { eventPlace } from "./share";
import type { EventDetail } from "./types";

type CardEvent = Pick<
	EventDetail,
	| "id"
	| "title"
	| "startsAt"
	| "endsAt"
	| "allDay"
	| "space"
	| "locationName"
	| "onlineUrl"
	| "hosts"
	| "flyerUrl"
	| "flyerLook"
	| "status"
>;

// カードの絵柄を変えたら上げる（作り置きの画像を全部作り直す）
const DESIGN = 3;

// カードに出るものから決まる版。変わったら画像を作り直す
export function cardVersion(e: CardEvent): string {
	return hash(
		JSON.stringify([
			DESIGN,
			e.title,
			formatWhen(e),
			e.startsAt,
			eventPlace(e),
			e.hosts[0]?.name ?? null,
			e.flyerUrl,
			e.flyerLook,
			e.status,
		]),
	).toString(36);
}

// カードの形。wide は左にフライヤー・右に題と日時（X は横長のまま出す）。
// center はフライヤーだけを中央に置く（Misskey などは画像の中央だけを切り出すので、wide だとフライヤーの左半分が落ちる）
export type CardShape = "wide" | "center";

export const parseCardShape = (v: string | null): CardShape =>
	v === "center" ? "center" : "wide";

// R2 に置く場所
export const cardKey = (id: string, shape: CardShape): string =>
	`cards/${id}${shape === "center" ? "-center" : ""}.png`;

// 会を消すときに消すカード。どの形も残さない
export const cardKeys = (ids: string[]): string[] =>
	ids.flatMap((id) => [cardKey(id, "wide"), cardKey(id, "center")]);

// 版を URL に入れる（X は画像を URL ごとに覚えるので、編集したら取り直させる）
export function cardImagePath(e: CardEvent, shape: CardShape = "wide"): string {
	return `/e/${e.id}/og.png?v=${cardVersion(e)}${shape === "center" ? "&shape=center" : ""}`;
}
