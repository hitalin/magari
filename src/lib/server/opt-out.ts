// 「載せないで」を、主催本人がその場で決める（/takedown）。運営は挟まらない。
// X でログインした本人の X の ID を控え、その ID が題・説明・告知に書かれた、予定表から写した会を消して、以後は写さない
import { and, eq, inArray, isNotNull, notLike, sql } from "drizzle-orm";
import { optedOut } from "./announce.ts";
import type { Db } from "./db/index.ts";
import { events, hostOptOuts } from "./db/schema.ts";

export async function listOptOuts(db: Db): Promise<Set<string>> {
	return new Set(
		(await db.select({ x: hostOptOuts.x }).from(hostOptOuts)).map((r) => r.x),
	);
}

export async function isOptedOut(db: Db, x: string): Promise<boolean> {
	const [row] = await db
		.select({ x: hostOptOuts.x })
		.from(hostOptOuts)
		.where(eq(hostOptOuts.x, x.toLowerCase()))
		.limit(1);
	return row !== undefined;
}

// 載せないと決める。もう写してある会は、済んだ会も含めて、次の取り込みを待たずに消す。
// 本人が引き取った会と自分で載せた会（source が無い）は本人のものなので、触らない。
// 運営が店に頼まれて手で書いた会（/manual）も、ここでは消さない。
// 消した会を返す（呼んだ側が、R2 のフライヤーと共有カードを消す）
export async function optOut(
	db: Db,
	x: string,
): Promise<{ id: string; coverKey: string | null }[]> {
	const lower = x.toLowerCase();
	await db.insert(hostOptOuts).values({ x: lower }).onConflictDoNothing();
	const mine = (
		await db
			.select({
				id: events.id,
				title: events.title,
				description: events.description,
				url: events.url,
				coverKey: events.coverKey,
			})
			.from(events)
			.where(
				and(
					isNotNull(events.source),
					notLike(events.source, "%/manual"),
					// ID の文字が入っている会だけを読み、主催かどうかは optedOut で確かめる
					sql`instr(lower(${events.title} || ' ' || coalesce(${events.description}, '') || ' ' || coalesce(${events.url}, '')), ${lower}) > 0`,
				),
			)
	).filter((e) => optedOut(e, new Set([lower])));
	for (let i = 0; i < mine.length; i += 90)
		await db.delete(events).where(
			inArray(
				events.id,
				mine.slice(i, i + 90).map((e) => e.id),
			),
		);
	return mine.map(({ id, coverKey }) => ({ id, coverKey }));
}

// また載せる。会は、次の取り込みで予定表から写し直される
export async function optIn(db: Db, x: string): Promise<void> {
	await db.delete(hostOptOuts).where(eq(hostOptOuts.x, x.toLowerCase()));
}
