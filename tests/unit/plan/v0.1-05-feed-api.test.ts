// 計画 v0.1 の受け入れテスト (wk が sha256 で固定する。変えない)
// 新着の流れ GET /api/feed: 公開にした夢だけが新しい順に、ランダムなユーザー名つきで出る。
// 持ち主の許可 (2026-11-26) の範囲: 公開の夢の本文・日付・ユーザー名とスタンプの数だけ。利用者 ID・非公開の夢・誰が押したかは出さない。
import { readFileSync } from "node:fs";
import { beforeEach, expect, test, vi } from "vitest";

const sw = vi.hoisted(() => ({
  generateRegistrationOptions: vi.fn(async () => ({ challenge: "c" })),
  generateAuthenticationOptions: vi.fn(async () => ({ challenge: "c" })),
  verifyRegistrationResponse: vi.fn(),
  verifyAuthenticationResponse: vi.fn(),
}));
vi.mock("@simplewebauthn/server", () => sw);

import { NOW, world } from "./worker-harness";

let w: ReturnType<typeof world>;
beforeEach(() => {
  w = world(sw);
});
type Item = Record<string, unknown>;
const feed = async (cookie: string, q = "") =>
  (await w.call("GET", `feed${q}`, { cookie })).body.dreams as Item[];

test("AC-1: 公開にした夢だけが新しい順に出る。非公開に戻すと消える", async () => {
  const a = await w.member();
  const b = await w.member();
  const p1 = await w.dream(a, "空を泳いだ", true, NOW);
  await w.dream(a, "ひみつの夢", false, NOW + 1);
  const p2 = await w.dream(b, "知らない駅", true, NOW + 2);
  expect((await feed(b)).map((x) => x.id)).toEqual([p2, p1]);
  await w.call("PATCH", `dreams/${p1}`, { cookie: a, body: { isPublic: false } });
  expect((await feed(b)).map((x) => x.id)).toEqual([p2]);
  expect(JSON.stringify(await feed(a))).not.toContain("ひみつの夢");
});

test("AC-2: 1 件の形は id・body・dreamtOn・handle・createdAt・stamps・mine だけ (利用者 ID は出ない)", async () => {
  const a = await w.member();
  const handle = (await w.call("GET", "profile", { cookie: a })).body.handle;
  const id = await w.dream(a, "雲がわたあめの味", true);
  const res = await w.call("GET", "feed", { cookie: a });
  expect(res.body).toEqual({
    dreams: [
      {
        id,
        body: "雲がわたあめの味",
        dreamtOn: "2026-11-26",
        handle,
        createdAt: NOW,
        stamps: { seen: 0, scary: 0, odd: 0, nice: 0 },
        mine: [],
      },
    ],
  });
  const users = w.d1.rows("SELECT id FROM users") as { id: string }[];
  for (const u of users) expect(res.text).not.toContain(u.id);
  expect(res.text).not.toMatch(/user_?id|is_?public|hidden/i);
});

test("AC-3: before (ミリ秒) より前だけ。1 回に 50 件まで", async () => {
  const a = await w.member();
  await w.dream(a, "夢 0", true, NOW);
  const ins = w.d1.db.prepare(
    "INSERT INTO dreams SELECT ?, user_id, ?, '2026-11-26', 1, 0, ?, ? FROM dreams LIMIT 1",
  );
  for (let i = 1; i < 55; i++) ins.run(`f${i}`, `夢 ${i}`, NOW + i, NOW + i);
  const first = await feed(a);
  expect(first.length).toBe(50);
  expect(first[0]?.body).toBe("夢 54");
  const next = await feed(a, `?before=${NOW + 5}`);
  expect(next.map((x) => x.body)).toEqual(["夢 4", "夢 3", "夢 2", "夢 1", "夢 0"]);
  expect((await w.call("GET", "feed?before=abc", { cookie: a })).status).toBe(200);
});

test("AC-4: 非表示 (hidden) の夢は出ない。ログインしていなければ 401", async () => {
  const a = await w.member();
  const id = await w.dream(a, "かくれる夢", true);
  w.d1.db.exec(`UPDATE dreams SET hidden = 1 WHERE id = '${id}'`);
  expect(await feed(a)).toEqual([]);
  expect((await w.call("GET", "feed")).status).toBe(401);
});

test("AC-5: 仕様 spec/Access.tla に公開の夢を読む動き (ReadPublic) と、その不変条件 (PrivateOwnerOnly) がある", () => {
  const tla = readFileSync("spec/Access.tla", "utf8");
  const cfg = readFileSync("spec/Access.cfg", "utf8");
  expect(tla).toMatch(/ReadPublic\(u, i\) ==/);
  expect(tla).toMatch(/PrivateOwnerOnly ==/);
  expect(cfg).toMatch(/INVARIANT[\s\S]*PrivateOwnerOnly/);
});
