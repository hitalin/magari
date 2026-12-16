# 開発の手引き

イベントカレンダー◱ を手元で動かし、検査し、デプロイするための手順です。設計の理由は [docs/DESIGN.md](docs/DESIGN.md) にあります。

## 技術スタック

- **Framework**: SvelteKit 3 (Svelte 5) + Tailwind CSS 4
- **Auth**: better-auth（X OAuth 2.0 / Misskey MiAuth / パスキー）
- **DB**: Cloudflare D1 + Drizzle
- **Deploy**: Cloudflare Workers（無料枠で動く）
- **Language**: TypeScript

選んだ理由と細部は [docs/DESIGN.md の「技術スタック」](docs/DESIGN.md#技術スタック) を参照してください。

## 手元で動かす

```sh
pnpm install
cp .dev.vars.example .dev.vars   # X の鍵などを入れる
pnpm db:migrate                  # ローカル D1 にマイグレーション
pnpm dev                         # http://localhost:5173
```

取り込みを手で走らせる（`IMPORT_ENABLED=1` のときだけ動く。本番は毎時の Cron）:

```sh
curl -X POST -H "Authorization: Bearer $IMPORT_TOKEN" http://localhost:5173/api/admin/import
```

## 検査

| コマンド | 見るもの |
|---|---|
| `pnpm check` | 型 |
| `pnpm lint` | 書式と lint（biome。`pnpm format` で直す） |
| `pnpm test` | 単体テスト（vitest） |
| `pnpm build && pnpm smoke` | 組み上げた Worker を手元で立てて、ひと通り叩く |

smoke が見るのは、公開と本人だけの応答の分け方、ログイン、間の作成と繰り返しなど。D1 は `.wrangler/smoke` に作り直すので、開発用のデータには触らない。

どれも push と pull request のたびに GitHub Actions で走る（`.github/workflows/ci.yml`）。

## DB を変える

```sh
pnpm db:generate         # src/lib/server/db/schema.ts から drizzle/ にマイグレーションを作る
pnpm db:migrate          # ローカル D1 に当てる
pnpm db:migrate:remote   # 本番の D1 に当てる（デプロイの前に）
```

## デプロイ

```sh
pnpm exec wrangler d1 create magari --location apac   # 初回のみ。ID を wrangler.jsonc に
pnpm db:migrate:remote
pnpm exec wrangler secret put BETTER_AUTH_SECRET      # ほか X_CLIENT_ID, X_CLIENT_SECRET
pnpm exec wrangler secret put VAPID_PRIVATE_KEY       # 通知（Web Push）の秘密鍵。対の公開鍵は wrangler.jsonc の VAPID_PUBLIC_KEY。手元では .dev.vars に同じ値を書く
pnpm exec wrangler secret put REPORT_WEBHOOK_URL      # 任意。運営への連絡が届いたら知らせる Webhook（Discord / Slack など）
pnpm deploy
```

## きょうの会の投稿（任意）

運営のアカウントで、その日に始まる会を毎日 X と Misskey に知らせる。決まりは [docs/DESIGN.md の「X 連携」](docs/DESIGN.md#x-連携) にあります。

- **X**: ログイン用とは別の OAuth 2.0 アプリを作り（Read and write、Callback は `https://<ドメイン>/admin/bot/x`）、secret に `X_POST_CLIENT_ID`・`X_POST_CLIENT_SECRET`・`X_POST_BEARER`（残高を読む）・`X_POST_ENABLED=1` を入れる。そのうえで `/admin/bot` の「X をつなぐ」を押す。
- **Misskey**: secret は要らない。bot の印を付けたアカウントでアクセストークンを発行し、`/admin/bot` にサーバーの名前と一緒に入れる。

つなぐまでは、何も投稿しない。
