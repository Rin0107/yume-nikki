// D1 に触れてよいのはこのファイルだけ (scripts/db-guard.mjs が CI で止める)。守りの部分 (wakuwaku guard で書き換え禁止)。
// 利用者のデータを読む・書く関数は全部 userId を受け取り、必ず `WHERE user_id = ?` を付ける (他人のデータを読めない・消せない)。
// 利用者をまたいで引くのは、ログインの途中 (Google の利用者番号の指紋・セッションの指紋から誰かを知る) だけ。
import { STAMP_KINDS, type StampKind } from "../stamps";

export interface DbEnv {
  DB: D1Database;
}

/** 1 人が持てる量の上限 (無料枠と、壊れたクライアントからサーバーを守る)。 */
export const LIMITS = { dreams: 5000, feed: 50, reportsToHide: 3, mutes: 1000 } as const;

/** 新着の流れの 1 件。利用者 ID・公開の印・非表示の印は入れない。 */
export interface PublicDream {
  id: string;
  body: string;
  dreamtOn: string;
  handle: string;
  createdAt: number;
  stamps: Record<string, number>;
  mine: string[];
}

export interface Profile {
  handle: string;
  agreedVersion: number;
}

export interface Dream {
  id: string;
  body: string;
  dreamtOn: string;
  isPublic: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface NewDream {
  id: string;
  body: string;
  dreamtOn: string;
  isPublic: boolean;
}

export interface DreamPatch {
  body?: string | undefined;
  isPublic?: boolean | undefined;
}

export interface Passkey {
  userId: string;
  publicKey: Uint8Array<ArrayBuffer>;
  counter: number;
  transports: string[];
}

export interface Challenge {
  challenge: string;
  pendingUser: string | null;
}

/** D1 の BLOB は、版によって ArrayBuffer・Uint8Array・数の配列で返る。どれでも Uint8Array にする。 */
export function toBytes(v: unknown): Uint8Array<ArrayBuffer> {
  if (v instanceof Uint8Array) return new Uint8Array(v);
  if (v instanceof ArrayBuffer) return new Uint8Array(v);
  if (Array.isArray(v)) return Uint8Array.from(v as number[]);
  throw new Error("BLOB でない");
}

interface DreamRow {
  id: string;
  body: string;
  dreamt_on: string;
  is_public: number;
  created_at: number;
  updated_at: number;
}

function toDream(r: DreamRow): Dream {
  return {
    id: r.id,
    body: r.body,
    dreamtOn: r.dreamt_on,
    isPublic: r.is_public === 1,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export class Store {
  readonly #db: D1Database;

  constructor(env: DbEnv) {
    this.#db = env.DB;
  }

  // ---- ログイン (利用者をまたぐのはここだけ) ----

  async putChallenge(
    id: string,
    challenge: string,
    purpose: string,
    pendingUser: string | null,
    expiresAt: number,
  ) {
    await this.#db
      .prepare(
        "INSERT INTO challenges (id, challenge, purpose, pending_user, expires_at) VALUES (?, ?, ?, ?, ?)",
      )
      .bind(id, challenge, purpose, pendingUser, expiresAt)
      .run();
  }

  /** 問題を取り出して消す (1 回しか使えない)。期限切れ・用途違いは null。古い問題もここで掃除する。 */
  async takeChallenge(id: string, purpose: string, now: number): Promise<Challenge | null> {
    const row = await this.#db
      .prepare("SELECT challenge, purpose, pending_user, expires_at FROM challenges WHERE id = ?")
      .bind(id)
      .first<{ challenge: string; purpose: string; pending_user: string | null; expires_at: number }>();
    await this.#db.batch([
      this.#db.prepare("DELETE FROM challenges WHERE id = ?").bind(id),
      this.#db.prepare("DELETE FROM challenges WHERE expires_at <= ?").bind(now),
    ]);
    if (row === null || row.purpose !== purpose || row.expires_at <= now) return null;
    return { challenge: row.challenge, pendingUser: row.pending_user };
  }

  /** Google の利用者番号の指紋から、利用者を引く。 */
  async findGoogleUser(subjectHash: string): Promise<string | null> {
    const row = await this.#db
      .prepare("SELECT user_id FROM google_logins WHERE subject_hash = ?")
      .bind(subjectHash)
      .first<{ user_id: string }>();
    return row === null ? null : row.user_id;
  }

  async createUserWithGoogle(userId: string, subjectHash: string, now: number) {
    await this.#db.batch([
      this.#db.prepare("INSERT INTO users (id, created_at) VALUES (?, ?)").bind(userId, now),
      this.#db
        .prepare("INSERT INTO google_logins (subject_hash, user_id, created_at) VALUES (?, ?, ?)")
        .bind(subjectHash, userId, now),
    ]);
  }

  /** この利用者に Google がつながっているか (パスキーのころの人は、つなぐまで false)。 */
  async hasGoogle(userId: string): Promise<boolean> {
    const row = await this.#db.prepare("SELECT 1 FROM google_logins WHERE user_id = ?").bind(userId).first();
    return row !== null;
  }

  /** 今の利用者に Google をつなぐ (パスキーのころのアカウントの引き継ぎ)。もう別の Google がつながっていれば false。 */
  async linkGoogle(userId: string, subjectHash: string, now: number): Promise<boolean> {
    const r = await this.#db
      .prepare(
        "INSERT OR IGNORE INTO google_logins (subject_hash, user_id, created_at) SELECT ?, id, ? FROM users WHERE id = ?",
      )
      .bind(subjectHash, now, userId)
      .run();
    return r.meta.changes > 0;
  }

  // ---- パスキー: もう使わない (ログインは Google だけ)。src/worker/auth.ts (守りの部分、人だけが消せる) が
  // まだ呼ぶので残している。auth.ts を消すときに、この 3 つと Passkey の型も消す ----

  async createUserWithPasskey(
    userId: string,
    credentialId: string,
    key: Omit<Passkey, "userId">,
    now: number,
  ) {
    await this.#db.batch([
      this.#db.prepare("INSERT INTO users (id, created_at) VALUES (?, ?)").bind(userId, now),
      this.#db
        .prepare(
          "INSERT INTO passkeys (credential_id, user_id, public_key, counter, transports, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        )
        .bind(credentialId, userId, key.publicKey, key.counter, JSON.stringify(key.transports), now),
    ]);
  }

  async findPasskey(credentialId: string): Promise<Passkey | null> {
    const row = await this.#db
      .prepare("SELECT user_id, public_key, counter, transports FROM passkeys WHERE credential_id = ?")
      .bind(credentialId)
      .first<{ user_id: string; public_key: unknown; counter: number; transports: string }>();
    if (row === null) return null;
    return {
      userId: row.user_id,
      publicKey: toBytes(row.public_key),
      counter: row.counter,
      transports: JSON.parse(row.transports) as string[],
    };
  }

  async updateCounter(userId: string, credentialId: string, counter: number) {
    await this.#db
      .prepare("UPDATE passkeys SET counter = ? WHERE credential_id = ? AND user_id = ?")
      .bind(counter, credentialId, userId)
      .run();
  }

  async putLogin(userId: string, sidHash: string, expiresAt: number, now: number) {
    await this.#db
      .prepare("INSERT INTO logins (sid_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)")
      .bind(sidHash, userId, expiresAt, now)
      .run();
  }

  /** セッションの指紋から利用者を引く。期限切れは null (消す)。 */
  async findLogin(sidHash: string, now: number): Promise<string | null> {
    const row = await this.#db
      .prepare("SELECT user_id, expires_at FROM logins WHERE sid_hash = ?")
      .bind(sidHash)
      .first<{ user_id: string; expires_at: number }>();
    if (row === null) return null;
    if (row.expires_at <= now) {
      await this.deleteLogin(sidHash);
      return null;
    }
    return row.user_id;
  }

  async deleteLogin(sidHash: string) {
    await this.#db.prepare("DELETE FROM logins WHERE sid_hash = ?").bind(sidHash).run();
  }

  /** アカウントと全データを消す。 */
  async deleteUser(userId: string) {
    // 自分の行と、自分の夢に他人が付けた行 (スタンプ・通報) を、夢より先に消す
    const dreamRows = ["stamps", "reports"].map((t) =>
      this.#db
        .prepare(
          `DELETE FROM ${t} WHERE user_id = ? OR dream_id IN (SELECT id FROM dreams WHERE user_id = ?)`,
        )
        .bind(userId, userId),
    );
    const ownRows = ["actions", "dreams", "profiles", "logins", "google_logins", "passkeys"].map((t) =>
      this.#db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).bind(userId),
    );
    await this.#db.batch([
      ...dreamRows,
      this.#db.prepare("DELETE FROM mutes WHERE user_id = ? OR muted_user = ?").bind(userId, userId),
      ...ownRows,
      this.#db.prepare("DELETE FROM users WHERE id = ?").bind(userId),
    ]);
  }

  // ---- 利用者のデータ (全部 user_id で絞る) ----

  async getProfile(userId: string): Promise<Profile | null> {
    const row = await this.#db
      .prepare("SELECT handle, agreed_version FROM profiles WHERE user_id = ?")
      .bind(userId)
      .first<{ handle: string; agreed_version: number }>();
    return row === null ? null : { handle: row.handle, agreedVersion: row.agreed_version };
  }

  /** プロフィールがなければ作る。ユーザー名が他人と重なって作れなければ null。 */
  async ensureProfile(userId: string, handle: string, now: number): Promise<Profile | null> {
    await this.#db
      .prepare(
        "INSERT OR IGNORE INTO profiles (user_id, handle, agreed_version, created_at) VALUES (?, ?, 0, ?)",
      )
      .bind(userId, handle, now)
      .run();
    return this.getProfile(userId);
  }

  /** 同意した規約の版を書く。プロフィールがなければ false。 */
  async agree(userId: string, version: number): Promise<boolean> {
    const r = await this.#db
      .prepare("UPDATE profiles SET agreed_version = ? WHERE user_id = ?")
      .bind(version, userId)
      .run();
    return r.meta.changes > 0;
  }

  /** ユーザー名を変える。ほかの人が使っていれば "taken" (自分の今の名前はよい)。 */
  async setHandle(userId: string, handle: string): Promise<"ok" | "taken"> {
    const owner = await this.#db
      .prepare("SELECT user_id FROM profiles WHERE handle = ?")
      .bind(handle)
      .first<{ user_id: string }>();
    if (owner !== null && owner.user_id !== userId) return "taken";
    await this.#db.prepare("UPDATE profiles SET handle = ? WHERE user_id = ?").bind(handle, userId).run();
    return "ok";
  }

  /** 夢を足す。上限に達していれば "limit"。 */
  async addDream(userId: string, d: NewDream, now: number): Promise<"ok" | "limit"> {
    if ((await this.#count("dreams", userId)) >= LIMITS.dreams) return "limit";
    await this.#db
      .prepare(
        "INSERT INTO dreams (id, user_id, body, dreamt_on, is_public, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      )
      .bind(d.id, userId, d.body, d.dreamtOn, d.isPublic ? 1 : 0, now, now)
      .run();
    return "ok";
  }

  /** 自分の夢を、見た日の新しい順 (同じ日は書いた順の新しい順) で。 */
  async listDreams(userId: string, limit: number): Promise<Dream[]> {
    const { results } = await this.#db
      .prepare(
        "SELECT id, body, dreamt_on, is_public, created_at, updated_at FROM dreams WHERE user_id = ? ORDER BY dreamt_on DESC, created_at DESC, id DESC LIMIT ?",
      )
      .bind(userId, limit)
      .all<DreamRow>();
    return results.map(toDream);
  }

  async updateDream(userId: string, id: string, p: DreamPatch, now: number): Promise<boolean> {
    const isPublic = p.isPublic === undefined ? null : p.isPublic ? 1 : 0;
    const r = await this.#db
      .prepare(
        "UPDATE dreams SET body = coalesce(?, body), is_public = coalesce(?, is_public), updated_at = ? WHERE id = ? AND user_id = ?",
      )
      .bind(p.body ?? null, isPublic, now, id, userId)
      .run();
    return r.meta.changes > 0;
  }

  /** 自分の夢と、それに付いたスタンプ・通報を消す。 */
  async deleteDream(userId: string, id: string): Promise<boolean> {
    const res = await this.#db.batch([
      ...["stamps", "reports"].map((t) =>
        this.#db
          .prepare(`DELETE FROM ${t} WHERE dream_id = (SELECT id FROM dreams WHERE id = ? AND user_id = ?)`)
          .bind(id, userId),
      ),
      this.#db.prepare("DELETE FROM dreams WHERE id = ? AND user_id = ?").bind(id, userId),
    ]);
    return (res[2] as D1Result).meta.changes > 0;
  }

  // 利用者をまたぐ読み: 公開の夢だけ・持ち主の許可 2026-11-26。
  // 出すのは本文・日付・ユーザー名とスタンプの数、viewer 自身が押したものだけ。利用者 ID・非公開の夢・誰が押したかは出さない。
  /** 新着の流れ。公開で非表示でない夢を、before より前で新しい順に。viewer がミュートした人の夢は出さない。 */
  async listPublic(viewerId: string, limit: number, before: number | null): Promise<PublicDream[]> {
    const { results } = await this.#db
      .prepare(
        "SELECT d.id, d.body, d.dreamt_on, d.created_at, p.handle FROM dreams d JOIN profiles p ON p.user_id = d.user_id WHERE d.is_public = 1 AND d.hidden = 0 AND d.created_at < ? AND d.user_id NOT IN (SELECT muted_user FROM mutes WHERE user_id = ?) ORDER BY d.created_at DESC, d.id DESC LIMIT ?",
      )
      .bind(before ?? Number.MAX_SAFE_INTEGER, viewerId, limit)
      .all<{ id: string; body: string; dreamt_on: string; created_at: number; handle: string }>();
    if (results.length === 0) return [];
    const ids = results.map((r) => r.id);
    const marks = ids.map(() => "?").join(", ");
    const counts = await this.#db
      .prepare(
        `SELECT dream_id, kind, count(*) AS n FROM stamps WHERE dream_id IN (${marks}) GROUP BY dream_id, kind`,
      )
      .bind(...ids)
      .all<{ dream_id: string; kind: string; n: number }>();
    const mine = await this.#db
      .prepare(`SELECT dream_id, kind FROM stamps WHERE dream_id IN (${marks}) AND user_id = ?`)
      .bind(...ids, viewerId)
      .all<{ dream_id: string; kind: string }>();
    return results.map((r) => {
      const stamps: Record<string, number> = { seen: 0, scary: 0, odd: 0, nice: 0 };
      for (const c of counts.results) if (c.dream_id === r.id && c.kind in stamps) stamps[c.kind] = c.n;
      const pressed = new Set(mine.results.filter((m) => m.dream_id === r.id).map((m) => m.kind));
      return {
        id: r.id,
        body: r.body,
        dreamtOn: r.dreamt_on,
        handle: r.handle,
        createdAt: r.created_at,
        stamps,
        mine: STAMP_KINDS.filter((k) => pressed.has(k)),
      };
    });
  }

  /** 公開で非表示でない夢を通報する (同じ人の 2 回目は数えない)。通報が LIMITS.reportsToHide 人になれば非表示。夢がなければ false。 */
  async report(userId: string, dreamId: string, now: number): Promise<boolean> {
    const dream = await this.#db
      .prepare("SELECT 1 FROM dreams WHERE id = ? AND is_public = 1 AND hidden = 0")
      .bind(dreamId)
      .first();
    if (dream === null) return false;
    await this.#db.batch([
      this.#db
        .prepare("INSERT OR IGNORE INTO reports (dream_id, user_id, created_at) VALUES (?, ?, ?)")
        .bind(dreamId, userId, now),
      this.#db
        .prepare(
          "UPDATE dreams SET hidden = 1 WHERE id = ? AND (SELECT count(*) FROM reports WHERE dream_id = ?) >= ?",
        )
        .bind(dreamId, dreamId, LIMITS.reportsToHide),
    ]);
    return true;
  }

  /** 公開の夢を書いた人を、自分の流れから見えなくする。誰をミュートしたかは書いた人に出さない。 */
  /** ミュートが LIMITS.mutes 人に達していれば "limit"。 */
  async mute(userId: string, dreamId: string, now: number): Promise<"ok" | "missing" | "self" | "limit"> {
    const row = await this.#db
      .prepare("SELECT user_id FROM dreams WHERE id = ? AND is_public = 1")
      .bind(dreamId)
      .first<{ user_id: string }>();
    if (row === null) return "missing";
    if (row.user_id === userId) return "self";
    const have = await this.#db
      .prepare("SELECT count(*) AS n FROM mutes WHERE user_id = ?")
      .bind(userId)
      .first<{ n: number }>();
    if ((have as { n: number }).n >= LIMITS.mutes) return "limit";
    await this.#db
      .prepare("INSERT OR IGNORE INTO mutes (user_id, muted_user, created_at) VALUES (?, ?, ?)")
      .bind(userId, row.user_id, now)
      .run();
    return "ok";
  }

  /** 自分がミュートした人のユーザー名 (ミュートした順)。利用者 ID は出さない。 */
  async listMutes(userId: string): Promise<{ handle: string }[]> {
    const { results } = await this.#db
      .prepare(
        "SELECT p.handle FROM mutes m JOIN profiles p ON p.user_id = m.muted_user WHERE m.user_id = ? ORDER BY m.created_at LIMIT ?",
      )
      .bind(userId, LIMITS.mutes)
      .all<{ handle: string }>();
    return results.map((r) => ({ handle: r.handle }));
  }

  /** 自分のミュートを、ユーザー名で外す。 */
  async unmute(userId: string, handle: string) {
    await this.#db
      .prepare(
        "DELETE FROM mutes WHERE user_id = ? AND muted_user = (SELECT user_id FROM profiles WHERE handle = ?)",
      )
      .bind(userId, handle)
      .run();
  }

  /** 回数の上限のための記録。1 時間より古い自分の記録はここで掃除する。 */
  async logAction(userId: string, action: string, now: number) {
    await this.#db.batch([
      this.#db
        .prepare("INSERT INTO actions (user_id, action, created_at) VALUES (?, ?, ?)")
        .bind(userId, action, now),
      this.#db
        .prepare("DELETE FROM actions WHERE user_id = ? AND created_at <= ?")
        .bind(userId, now - 3_600_000),
    ]);
  }

  /** 時刻より後の、自分のその操作の回数。 */
  async countActionsSince(userId: string, action: string, since: number): Promise<number> {
    const row = await this.#db
      .prepare("SELECT count(*) AS n FROM actions WHERE user_id = ? AND action = ? AND created_at > ?")
      .bind(userId, action, since)
      .first<{ n: number }>();
    return (row as { n: number }).n;
  }

  /** 公開で非表示でない夢に、自分のスタンプを付ける・外す。夢がなければ "missing"。 */
  async toggleStamp(
    userId: string,
    dreamId: string,
    kind: StampKind,
    now: number,
  ): Promise<"on" | "off" | "missing"> {
    const dream = await this.#db
      .prepare("SELECT 1 FROM dreams WHERE id = ? AND is_public = 1 AND hidden = 0")
      .bind(dreamId)
      .first();
    if (dream === null) return "missing";
    const removed = await this.#db
      .prepare("DELETE FROM stamps WHERE dream_id = ? AND user_id = ? AND kind = ?")
      .bind(dreamId, userId, kind)
      .run();
    if (removed.meta.changes > 0) return "off";
    await this.#db
      .prepare("INSERT INTO stamps (dream_id, user_id, kind, created_at) VALUES (?, ?, ?, ?)")
      .bind(dreamId, userId, kind, now)
      .run();
    return "on";
  }

  /** 時刻より後に書いた夢の数 (回数の上限のため)。 */
  async countDreamsSince(userId: string, since: number): Promise<number> {
    const row = await this.#db
      .prepare("SELECT count(*) AS n FROM dreams WHERE user_id = ? AND created_at > ?")
      .bind(userId, since)
      .first<{ n: number }>();
    return (row as { n: number }).n;
  }

  async #count(table: "dreams", userId: string): Promise<number> {
    const row = await this.#db
      .prepare(`SELECT count(*) AS n FROM ${table} WHERE user_id = ?`)
      .bind(userId)
      .first<{ n: number }>();
    return (row as { n: number }).n;
  }
}
