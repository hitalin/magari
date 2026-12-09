import type { Tool } from "#lib/graffiti.ts";

// いま手に持っている道具。右下のチョーク（Graffiti）で持ち、フライヤーの紙（FlyerDraw）も同じ道具で描く
export const hand = $state({
	holding: false,
	tool: "chalk" as Tool,
	color: 0,
	size: 1,
	// いまのページにある、描けるフライヤーの紙の数。壁の無いページでも、紙があればチョークを持てる
	papers: 0,
});
