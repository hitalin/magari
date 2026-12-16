// Cron の回ごとに走らせる、管理用の POST（worker.ts の scheduled）。式は wrangler.jsonc の triggers.crons と合わせる
export const cronPaths = (cron: string, importEnabled: boolean): string[] =>
	// 02:50 UTC = 11:50 JST
	cron === "50 2 * * *"
		? ["/api/admin/digest"]
		: ["/api/admin/series", ...(importEnabled ? ["/api/admin/import"] : [])];
