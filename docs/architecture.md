# yume-nikki — 設計

持ち主: **engineer**。設計を変えたら、同じ PR でここを書き直す。

## ドメインの言葉

- **夢** (dream): 本文 (500 文字まで)・見た日・公開か。書けるのは規約に同意した人だけ。個人が分かることは書けない
- **公開の夢** (public dream): 持ち主が公開にした、非表示でない夢。ログインした誰でも本文・見た日・ユーザー名とスタンプの数を読める (持ち主の許可 2026-11-26)。利用者 ID・非公開の夢・誰が押したかは出さない

## 層と依存の向き

- Worker (`src/worker/`)
  - `index.ts` — 入口。`/api/` の外は静的ファイル (`ASSETS`)。`/api/` は Origin の検査 → ログイン → セッションから利用者 ID → `api.ts`
  - `api.ts` — 利用者の API (機能を足す場所)。`Store` の関数だけを呼ぶ
  - `db.ts` (守り) — D1 に触れる唯一の場所。全部 userId で絞る。件数の上限 (`LIMITS`)
  - `google.ts` — Google のログイン (OpenID Connect の id_token を Google の公開鍵で確かめる。scope は openid だけ。client secret なし)。state と nonce は D1 に 5 分
  - `google-client.ts` — Google の OAuth クライアント ID (公開してよい値)
  - `auth.ts` (守り、もう呼ばない) — パスキーの名残。人が消す
  - `session.ts` (守り) — `__Host-sid` Cookie と、D1 の指紋 (SHA-256)
  - `security.ts` (守り) — 守りのヘッダー
- 画面 (`src/`)
  - 通信: `client.ts` (zod で答えを検査)・`google.ts` (Google の画面へ移る・戻った id_token をサーバーへ渡す)
  - 端末の保存: `storage.ts` (今は何も保存しない)
  - UI: `App.tsx` (外へは通信しない。自分の origin の `/api/` だけ)

## API

| 方法         | 道                           | 中身                                                                                                                                                   |
| ------------ | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| POST         | `/api/auth/register/options` | `{displayName?}` → `{challengeId, options}`                                                                                                            |
| POST         | `/api/auth/register/verify`  | `{challengeId, response}` → Cookie                                                                                                                     |
| POST         | `/api/auth/login/options`    | → `{challengeId, options}`                                                                                                                             |
| POST         | `/api/auth/login/verify`     | `{challengeId, response}` → Cookie                                                                                                                     |
| POST         | `/api/auth/logout`           | Cookie を消す                                                                                                                                          |
| GET          | `/api/me`                    | `{signedIn: true}` か 401                                                                                                                              |
| DELETE       | `/api/account`               | アカウントと全データを消す                                                                                                                             |
| GET          | `/api/profile`               | `{handle, agreedVersion, termsVersion}` (なければランダムなユーザー名で作る。利用者 ID は返さない)                                                     |
| PATCH        | `/api/profile`               | `{handle(1〜20 字・改行なし)}` → `{ok: true}` (ユーザー名を変える。個人が分かることは 400・ほかの人が使っていれば 409)                                 |
| POST         | `/api/agree`                 | `{version}` (今の規約の版だけ) → `{ok: true}`                                                                                                          |
| GET/POST     | `/api/dreams`                | 一覧 / `{body(1〜500 字), dreamtOn, isPublic}` (同意が要る・個人が分かることは 400・1 時間に 30 件で 429)                                              |
| PATCH/DELETE | `/api/dreams/:id`            | `{body?, isPublic?}` (同意と個人情報の検査は同じ) / 消す (付いたスタンプ・通報も)                                                                      |
| POST         | `/api/dreams/:id/stamps`     | `{kind: seen\|scary\|odd\|nice}` → `{ok: true, on}` (公開の夢だけ。もう一度で外れる。同意が要る・1 時間に 120 回で 429)                                |
| POST         | `/api/dreams/:id/report`     | 通報 → `{ok: true}` (公開の夢だけ。3 人で非表示。1 時間に 30 回で 429。誰が通報したかは書いた人に出さない)                                             |
| POST         | `/api/dreams/:id/mute`       | その夢を書いた人をミュート → `{ok: true}` (公開の夢だけ。自分は 400・1000 人まで・1 時間に 30 回で 429)                                                |
| GET/DELETE   | `/api/mutes`                 | 自分がミュートした人 `{mutes: [{handle}]}` / `{handle}` で外す                                                                                         |
| GET          | `/api/feed?before=`          | 新着の流れ。公開の夢を新しい順に 50 件 `{dreams: [{id, body, dreamtOn, handle, createdAt, stamps, mine}]}` (before はミリ秒。ミュートした人は出さない) |
| GET          | `/api/export`                | 自分のユーザー名と夢 (非公開も) の JSON `{handle, dreams}`                                                                                             |

GET 以外は `Origin` が `env.ORIGIN` と同じときだけ。応答は `Cache-Control: private, no-store`。
書く API (POST/PATCH `/api/dreams`・stamps・report・mute) は同意の確認が先 (403)。同意していない人には、形の検査・回数の上限の結果も返さない。消す・読む・同意は同意の前でもできる。

## 仕様との対応

- `spec/Access.tla` の `PrivateOwnerOnly` (`ReadPublic` で公開の夢だけは誰でも読める) — `tests/unit/worker.test.ts` の `Spec_PrivateOwnerOnly`
- `spec/Access.tla` の `NoExpiredAccess` — `tests/unit/db.test.ts` の `Spec_NoExpiredAccess`

## 配り方

`npm run bundle` が `dist/` (静的) と `bundle/worker.js` (Worker を 1 ファイルに) を作る。
`wk deploy` がそれと `migrations/` を deploy ブランチに置き、本番の `wrangler.jsonc` (名前・D1 の database_id・ORIGIN) を作る。
Cloudflare で動くのは版固定の wrangler だけ (工場の書いたコードは鍵のある所で動かない)。

## 決めたこと

- 2026-11-15 ログインはパスキーだけ (Google 認証は OAuth の secret とメールが付くのでやめた)。持ち主の決定
- 2026-11-29 サーバーは文字の夢だけを持つ。雛形の残りの表は 0003 の migration で消した (DESIGN §7)
- 2026-12-09 ログインは Google だけ (パスキーはやめる)。持ち主の決定「きせかえもほかも、ぱすきーじゃなくてGoogleろぐいんだけ、にして」。秘密の値を持たないよう、id_token を公開鍵で確かめる形 (client secret なし)・scope は openid だけ・sub は指紋だけ
