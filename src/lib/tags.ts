// タグ: 団体（界隈）を、一覧の絞り込みに使う。選んだタグは URL の ?group= に持つ（エリアと違って、端末には覚えない）

// path の一覧を tag で絞った行き先。current（いま選んでいるタグ）と同じなら外す
export function tagHref(
	path: string,
	tag: string | null,
	current?: string | null,
): string {
	return tag && tag !== current ? `${path}?group=${tag}` : path;
}

// イベントの一覧に出すタグ（/api/groups）
export type Tag = {
	handle: string;
	name: string;
	avatarUrl: string | null;
	// 今から先の公開の間の数
	upcoming: number;
};
