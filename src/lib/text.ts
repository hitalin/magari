// 紹介文やお知らせの簡易記法。HTML は一切通さず、構造だけ返して Svelte 側で描画する。
export type Block =
	| { type: "h2"; text: string }
	| { type: "p"; lines: string[] }
	| { type: "ul"; items: string[] };

export function parseBlocks(text: string | null | undefined): Block[] {
	if (!text) return [];
	const blocks: Block[] = [];
	let para: string[] = [];
	let list: string[] = [];
	const flush = () => {
		if (para.length) blocks.push({ type: "p", lines: para });
		if (list.length) blocks.push({ type: "ul", items: list });
		para = [];
		list = [];
	};
	for (const raw of text.replace(/\r\n/g, "\n").split("\n")) {
		const line = raw.trim();
		if (!line) {
			flush();
		} else if (line.startsWith("## ")) {
			flush();
			blocks.push({ type: "h2", text: line.slice(3).trim() });
		} else if (line.startsWith("- ")) {
			if (para.length) flush();
			list.push(line.slice(2).trim());
		} else {
			if (list.length) flush();
			para.push(line);
		}
	}
	flush();
	return blocks;
}

// 紹介の頭の 1 行。一覧や検索結果、meta description のような、短い説明の要る所に使う
export function lead(text: string | null | undefined): string | null {
	const first = parseBlocks(text)[0];
	if (!first) return null;
	const line =
		first.type === "p"
			? first.lines.join(" ")
			: first.type === "h2"
				? first.text
				: first.items[0];
	return [...line].slice(0, 200).join("") || null;
}
