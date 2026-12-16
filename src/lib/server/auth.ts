import { passkey } from "@better-auth/passkey";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { and, eq, isNull } from "drizzle-orm";
import type { Db } from "./db";
import * as schema from "./db/schema";
import { adoptOnLink } from "./link-empty-user.ts";
import { miauth } from "./miauth.ts";
import { rememberX, xUserFields } from "./x-username.ts";

export type AuthEnv = {
	PUBLIC_ORIGIN: string;
	BETTER_AUTH_SECRET: string;
	X_CLIENT_ID?: string;
	X_CLIENT_SECRET?: string;
};

// ログインは X と Misskey（MiAuth）だけ。メールは使わない（確認メールの配送が要るため）。
export function createAuth(db: Db, env: AuthEnv) {
	const origin = new URL(env.PUBLIC_ORIGIN);
	// まだ何も作っていないユーザーか（ページも会も無い）
	const isEmptyUser = async (userId: string) => {
		const rows = await db.batch([
			db
				.select({ id: schema.actors.id })
				.from(schema.actors)
				.where(eq(schema.actors.userId, userId))
				.limit(1),
			db
				.select({ id: schema.actorMembers.actorId })
				.from(schema.actorMembers)
				.where(eq(schema.actorMembers.userId, userId))
				.limit(1),
			db
				.select({ id: schema.events.id })
				.from(schema.events)
				.where(eq(schema.events.createdByUserId, userId))
				.limit(1),
		]);
		return rows.every((r) => r.length === 0);
	};
	const adopt = adoptOnLink(isEmptyUser);
	const remember = rememberX(async (userId, x) => {
		await db
			.update(schema.actors)
			.set({ xHandle: x, updatedAt: new Date() })
			.where(
				and(eq(schema.actors.userId, userId), isNull(schema.actors.xHandle)),
			);
	});
	return betterAuth({
		baseURL: env.PUBLIC_ORIGIN,
		secret: env.BETTER_AUTH_SECRET,
		database: drizzleAdapter(db, { provider: "sqlite", schema }),
		emailAndPassword: { enabled: false },
		// ログインした端末の IP アドレスとブラウザの種類は、使いみちが無いので残さない
		databaseHooks: {
			session: {
				create: {
					before: async (session) => ({
						data: { ...session, ipAddress: null, userAgent: null },
					}),
				},
			},
		},
		// 本人によるアカウント削除（メール確認なしで即時）
		user: {
			deleteUser: { enabled: true },
			additionalFields: xUserFields,
			// 寄せてから覚える（寄せられなかった X は覚えない）
			validateUserInfo: async (data, ctx) => {
				await adopt(data, ctx);
				await remember(data, ctx);
			},
		},
		// ログイン中の本人が X / Misskey をつなぐ。メールは使っていないので、メール不一致を理由に拒まない
		account: {
			accountLinking: {
				enabled: true,
				allowDifferentEmails: true,
				trustedProviders: ["twitter"],
			},
		},
		socialProviders:
			env.X_CLIENT_ID && env.X_CLIENT_SECRET
				? {
						twitter: {
							clientId: env.X_CLIENT_ID,
							clientSecret: env.X_CLIENT_SECRET,
							// 既定の users.email は Free プランのアプリでは許可されず、X が「アプリにアクセスを許可できません」を返す。
							// メールは使わないので要求しない（無ければ better-auth がダミーを入れる）。
							disableDefaultScope: true,
							scope: ["tweet.read", "users.read", "offline.access"],
							// X のアイコンは 48px の _normal で来るので 400px に差し替える
							mapProfileToUser: (profile) => ({
								image: profile.data.profile_image_url?.replace(
									"_normal.",
									"_400x400.",
								),
								xUsername: profile.data.username,
							}),
						},
					}
				: {},
		plugins: [
			passkey({
				rpID: origin.hostname,
				rpName: "イベントカレンダー◱",
				origin: env.PUBLIC_ORIGIN,
			}),
			miauth({
				appName: "イベントカレンダー◱",
				isEmptyUser,
			}),
		],
	});
}

export type Auth = ReturnType<typeof createAuth>;
