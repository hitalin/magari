import type { ActorRef, EventSummary } from "./types";

export type ListItem =
	| { kind: "event"; event: EventSummary }
	| { kind: "group"; actor: ActorRef; events: EventSummary[] };

export const primaryActor = (e: EventSummary): ActorRef | null =>
	e.hosts[0] ?? e.space ?? null;

// そのページ自身の会か。ページの中の一覧では、行ごとに同じ名前と顔を繰り返さない。
// ほかの人がハコで開く会と共同主催の会は、誰の会かが要るので違う。
export const ownedBy = (e: EventSummary, handle: string | undefined): boolean =>
	!!handle && e.hosts.length <= 1 && primaryActor(e)?.handle === handle;

// 同じ主催者の会が 1 日に多数ある（まとめサイトの取り込みなど）ときは 1 行に畳む。
export function collapseByActor(
	events: EventSummary[],
	threshold = 4,
): ListItem[] {
	const counts = new Map<string, number>();
	for (const e of events) {
		const a = primaryActor(e);
		if (a) counts.set(a.handle, (counts.get(a.handle) ?? 0) + 1);
	}
	const out: ListItem[] = [];
	const groups = new Map<string, ListItem & { kind: "group" }>();
	for (const e of events) {
		const a = primaryActor(e);
		if (a && (counts.get(a.handle) ?? 0) >= threshold) {
			let g = groups.get(a.handle);
			if (!g) {
				g = { kind: "group", actor: a, events: [] };
				groups.set(a.handle, g);
				out.push(g);
			}
			g.events.push(e);
		} else {
			out.push({ kind: "event", event: e });
		}
	}
	return out;
}

// 繰り返し開かれる会（同じ主催・ハコの、同じ題の会）は、いちばん先の 1 つだけを残す。
// 繰り返しの印（series）でなく題で見るのは、取り込んだ予定表の繰り返しも 1 回ずつの会として入っているため。
// 主催もハコも無い会は、題が同じでも別の会として残す
export function firstOfRepeats(events: EventSummary[]): EventSummary[] {
	const seen = new Set<string>();
	return events.filter((e) => {
		const a = primaryActor(e);
		if (!a) return true;
		const k = `${a.handle}\n${e.title.trim()}`;
		if (seen.has(k)) return false;
		seen.add(k);
		return true;
	});
}
