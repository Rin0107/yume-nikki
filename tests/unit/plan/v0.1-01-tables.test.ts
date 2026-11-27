// 計画 v0.1 の受け入れテスト (wk が sha256 で固定する。変えない)
// 夢日記の表 (migrations/0002_dreams.sql) と、利用者ごとのプロフィール (ランダムなユーザー名・同意した規約の版)。
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { Store } from "../../../src/worker/db";
import { fakeEnv } from "../fake-d1";

const NOW = 1_800_000_000_000;
const KEY = { publicKey: new Uint8Array([1]), counter: 0, transports: [] };

async function setup(foreignKeys = true) {
  const { d1, env } = fakeEnv(foreignKeys);
  const s = new Store(env);
  for (const u of ["ua", "ub"]) await s.createUserWithPasskey(u, `cred-${u}`, KEY, NOW);
  return { d1, s };
}

const cols = (d1: ReturnType<typeof fakeEnv>["d1"], t: string) =>
  (d1.rows(`PRAGMA table_info(${t})`) as { name: string }[]).map((c) => c.name).sort();

test("AC-1: 表 profiles・dreams・stamps・reports・mutes・actions がこの欄で作られる", async () => {
  const { d1 } = await setup();
  expect(cols(d1, "profiles")).toEqual(["agreed_version", "created_at", "handle", "user_id"]);
  expect(cols(d1, "dreams")).toEqual(
    ["body", "created_at", "dreamt_on", "hidden", "id", "is_public", "updated_at", "user_id"].sort(),
  );
  expect(cols(d1, "stamps")).toEqual(["created_at", "dream_id", "kind", "user_id"]);
  expect(cols(d1, "reports")).toEqual(["created_at", "dream_id", "user_id"]);
  expect(cols(d1, "mutes")).toEqual(["created_at", "muted_user", "user_id"]);
  expect(cols(d1, "actions")).toEqual(["action", "created_at", "user_id"]);
});

test("AC-2: ensureProfile は 1 回目に作り、2 回目は同じものを返す。ユーザー名が他人と同じなら null", async () => {
  const { s } = await setup();
  expect(await s.ensureProfile("ua", "ねむいアザラシ", NOW)).toEqual({
    handle: "ねむいアザラシ",
    agreedVersion: 0,
  });
  expect(await s.ensureProfile("ua", "べつの名前", NOW)).toEqual({
    handle: "ねむいアザラシ",
    agreedVersion: 0,
  });
  expect(await s.getProfile("ua")).toEqual({ handle: "ねむいアザラシ", agreedVersion: 0 });
  expect(await s.getProfile("ub")).toBeNull();
  expect(await s.ensureProfile("ub", "ねむいアザラシ", NOW)).toBeNull();
  expect(await s.getProfile("ub")).toBeNull();
});

test("AC-3: agree は同意した版を書く。プロフィールがなければ false", async () => {
  const { s } = await setup();
  await s.ensureProfile("ua", "3時のクジラ", NOW);
  expect(await s.agree("ua", 2)).toBe(true);
  expect(await s.getProfile("ua")).toEqual({ handle: "3時のクジラ", agreedVersion: 2 });
  expect(await s.agree("ub", 2)).toBe(false);
});

test("AC-4: アカウントを消すと、その人の行は新しい表からも全部消える (外部キーに頼らない)", async () => {
  const { d1, s } = await setup(false);
  await s.ensureProfile("ua", "a", NOW);
  await s.ensureProfile("ub", "b", NOW);
  d1.db.exec(`INSERT INTO dreams VALUES ('d1', 'ua', '夢', '2026-11-26', 1, 0, ${NOW}, ${NOW})`);
  d1.db.exec(`INSERT INTO dreams VALUES ('d2', 'ub', '夢', '2026-11-26', 1, 0, ${NOW}, ${NOW})`);
  d1.db.exec(`INSERT INTO stamps VALUES ('d1', 'ub', 'seen', ${NOW}), ('d2', 'ua', 'seen', ${NOW})`);
  d1.db.exec(`INSERT INTO reports VALUES ('d1', 'ub', ${NOW}), ('d2', 'ua', ${NOW})`);
  d1.db.exec(`INSERT INTO mutes VALUES ('ua', 'ub', ${NOW}), ('ub', 'ua', ${NOW})`);
  d1.db.exec(`INSERT INTO actions VALUES ('ua', 'stamp', ${NOW}), ('ub', 'stamp', ${NOW})`);
  await s.deleteUser("ua");
  for (const t of ["profiles", "dreams", "stamps", "reports", "mutes", "actions"]) {
    const json = JSON.stringify(d1.rows(`SELECT * FROM ${t}`));
    expect(json, t).not.toContain('"ua"');
    expect(json, t).not.toContain('"d1"');
  }
  expect(d1.rows("SELECT id FROM dreams")).toEqual([{ id: "d2" }]);
  expect(d1.rows("SELECT handle FROM profiles")).toEqual([{ handle: "b" }]);
});

test("AC-5: DATA.md に新しい表と、夢の本文を残す期間が書かれている", () => {
  const data = readFileSync("DATA.md", "utf8");
  for (const t of ["profiles", "dreams", "stamps", "reports", "mutes", "actions"])
    expect(data).toContain(`\`${t}\``);
  expect(data).toContain("同意した規約の版");
  expect(data).toContain("消すまで残す");
});
