// ハコ一覧の上に出す「界隈」の帯。ハコを束ねている団体を、軒数の多い順に並べる
type Group = { handle: string; name: string; avatarUrl: string | null };
type Grouped = { group: Group | null };

// all は一覧のすべてのハコ、shown は絞り込んで出ているハコ。出ているハコのある団体だけを残し、軒数は全体で数える
export function spaceGroups(
	all: Grouped[],
	shown: Grouped[],
): (Group & { count: number })[] {
	const visible = new Set(shown.map((s) => s.group?.handle));
	const groups = new Map<string, Group & { count: number }>();
	for (const { group } of all) {
		if (!group || !visible.has(group.handle)) continue;
		const g = groups.get(group.handle) ?? { ...group, count: 0 };
		g.count++;
		groups.set(group.handle, g);
	}
	return [...groups.values()].sort(
		(a, b) => b.count - a.count || a.name.localeCompare(b.name, "ja"),
	);
}
