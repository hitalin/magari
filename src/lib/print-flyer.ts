// フライヤーやポスターだけを紙 1 枚に刷る（layout.css の html.print-flyer と .print-sheet）。
// ページをそのまま印刷するときは今までどおり

// 印刷ボタンのアイコン（プリンター）
export const PRINT_ICON =
	"M7 3h10v4H7zM5 8h14a2 2 0 0 1 2 2v7h-4v4H7v-4H3v-7a2 2 0 0 1 2-2zm4 7v4h6v-4zm8-4.5a1 1 0 1 0 0 2 1 1 0 0 0 0-2z";

export async function printSheet(
	sheet: HTMLElement | undefined,
	done: () => void,
): Promise<void> {
	// 刷る画像（縮小版でなく元の画像に替えてある）を読み終えてから
	await sheet
		?.querySelector("img")
		?.decode()
		.catch(() => {});
	document.documentElement.classList.add("print-flyer");
	// 印刷の窓を閉じるまで待たないブラウザがあるので、終わりは afterprint で知る
	window.addEventListener(
		"afterprint",
		() => {
			document.documentElement.classList.remove("print-flyer");
			done();
		},
		{ once: true },
	);
	window.print();
}
