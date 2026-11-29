// 計画 v0.1 の受け入れテスト (wk が sha256 で固定する。変えない)
// 夢を D1 に置く Store の関数。自分の夢は自分だけが読める・変えられる・消せる (Spec_OwnerOnly)。
import { expect, test } from "vitest";
import { LIMITS, Store } from "../../../src/worker/db";
import { fakeEnv } from "../fake-d1";

const NOW = 1_800_000_000_000;
const KEY = { publicKey: new Uint8Array([1]), counter: 0, transports: [] };

async function setup() {
  const { d1, env } = fakeEnv();
  const s = new Store(env);
  for (const u of ["ua", "ub"]) await s.createUserWithPasskey(u, `cred-${u}`, KEY, NOW);
  return { d1, s };
}
const d = (id: string, dreamtOn = "2026-11-26", isPublic = false) => ({
  id,
  body: `夢 ${id}`,
  dreamtOn,
  isPublic,
});

test("AC-1: 足した夢は、見た日の新しい順 (同じ日は書いた順の新しい順) で返る", async () => {
  const { s } = await setup();
  expect(await s.addDream("ua", d("a", "2026-11-25"), NOW)).toBe("ok");
  expect(await s.addDream("ua", d("b", "2026-11-26", true), NOW + 1)).toBe("ok");
  expect(await s.addDream("ua", d("c", "2026-11-26"), NOW + 2)).toBe("ok");
  const list = await s.listDreams("ua", 100);
  expect(list.map((x) => x.id)).toEqual(["c", "b", "a"]);
  expect(list[1]).toEqual({
    id: "b",
    body: "夢 b",
    dreamtOn: "2026-11-26",
    isPublic: true,
    createdAt: NOW + 1,
    updatedAt: NOW + 1,
  });
  expect((await s.listDreams("ua", 2)).length).toBe(2);
});

test("AC-2: updateDream は本文と公開範囲を変え、updatedAt を進める", async () => {
  const { s } = await setup();
  await s.addDream("ua", d("a"), NOW);
  expect(await s.updateDream("ua", "a", { body: "書き足した" }, NOW + 5)).toBe(true);
  expect(await s.updateDream("ua", "a", { isPublic: true }, NOW + 6)).toBe(true);
  expect((await s.listDreams("ua", 10))[0]).toMatchObject({
    body: "書き足した",
    isPublic: true,
    updatedAt: NOW + 6,
  });
  expect(await s.updateDream("ua", "a", { isPublic: false }, NOW + 7)).toBe(true);
  expect((await s.listDreams("ua", 10))[0]?.isPublic).toBe(false);
  expect(await s.updateDream("ua", "nope", { body: "x" }, NOW)).toBe(false);
});

test("AC-3: Spec_OwnerOnly: ほかの人の夢は読めない・変えられない・消せない", async () => {
  const { s } = await setup();
  await s.addDream("ua", d("a", "2026-11-26", true), NOW);
  expect(await s.listDreams("ub", 100)).toEqual([]);
  expect(await s.updateDream("ub", "a", { body: "のっとり" }, NOW)).toBe(false);
  expect(await s.deleteDream("ub", "a")).toBe(false);
  expect((await s.listDreams("ua", 100))[0]?.body).toBe("夢 a");
});

test("AC-4: deleteDream は夢と、それに付いたスタンプ・通報も消す", async () => {
  const { d1, s } = await setup();
  await s.addDream("ua", d("a", "2026-11-26", true), NOW);
  d1.db.exec(`INSERT INTO stamps VALUES ('a', 'ub', 'seen', ${NOW})`);
  d1.db.exec(`INSERT INTO reports VALUES ('a', 'ub', ${NOW})`);
  expect(await s.deleteDream("ua", "a")).toBe(true);
  expect(await s.deleteDream("ua", "a")).toBe(false);
  for (const t of ["dreams", "stamps", "reports"]) expect(d1.rows(`SELECT * FROM ${t}`), t).toEqual([]);
});

test("AC-5: 1 人の夢は LIMITS.dreams 件まで。countDreamsSince は時刻より後に書いた数", async () => {
  const { d1, s } = await setup();
  expect(LIMITS.dreams).toBe(5000);
  await s.addDream("ua", d("x"), NOW);
  await s.addDream("ua", d("y"), NOW + 10);
  expect(await s.countDreamsSince("ua", NOW)).toBe(1);
  expect(await s.countDreamsSince("ua", NOW - 1)).toBe(2);
  expect(await s.countDreamsSince("ub", 0)).toBe(0);
  const ins = d1.db.prepare("INSERT INTO dreams VALUES (?, 'ua', '夢', '2026-01-01', 0, 0, 0, 0)");
  for (let i = 0; i < LIMITS.dreams - 2; i++) ins.run(`f${i}`);
  expect(await s.addDream("ua", d("over"), NOW)).toBe("limit");
  expect(await s.addDream("ub", d("ok"), NOW)).toBe("ok");
});
