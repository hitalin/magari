// 要素が画面に近づいたら fn を呼ぶ。続きを押さずに足していく、タイムライン式のページ送りに使う。
// 呼び終わってもまだ近くにあれば、もう一度呼ぶ（足したぶんが少なくて、画面が埋まらないとき）
export function nearView(node: HTMLElement, fn: () => Promise<unknown>) {
	let busy = false;
	const io = new IntersectionObserver(
		async ([entry]) => {
			if (!entry.isIntersecting || busy) return;
			busy = true;
			await fn();
			busy = false;
			// 見えたままだと次の知らせが来ないので、見張り直す
			io.unobserve(node);
			io.observe(node);
		},
		// 端に着く前に取り始めて、送る手を止めさせない
		{ rootMargin: "800px 0px" },
	);
	io.observe(node);
	return { destroy: () => io.disconnect() };
}
