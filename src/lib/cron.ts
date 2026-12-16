// Cron の回ごとに走らせる、管理用の POST（worker.ts の scheduled）。式は wrangler.jsonc の triggers.crons と合わせる
export const cronPaths = (cron: string, importEnabled: boolean): string[] =>
	// 02:50 UTC = 11:50 JST は X、02:55 は Misskey（送り先ごとに回を分け、1 回の外向きの通信を増やさない）
	cron === "50 2 * * *"
		? ["/api/admin/digest"]
		: cron === "55 2 * * *"
			? ["/api/admin/digest?channel=misskey"]
			: ["/api/admin/series", ...(importEnabled ? ["/api/admin/import"] : [])];
