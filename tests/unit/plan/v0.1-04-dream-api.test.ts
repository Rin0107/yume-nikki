// 計画 v0.1 の受け入れテスト (wk が sha256 で固定する。変えない)
// 夢の API: GET/POST /api/dreams、PATCH/DELETE /api/dreams/:id。
// 規約に同意していなければ書けない (403)。個人が分かることは書けない (400)。長さの上限 (400)。1 時間に 30 件まで (429)。
import { beforeEach, expect, test, vi } from "vitest";

const sw = vi.hoisted(() => ({
  generateRegistrationOptions: vi.fn(async () => ({ challenge: "c" })),
  generateAuthenticationOptions: vi.fn(async () => ({ challenge: "c" })),
  verifyRegistrationResponse: vi.fn(),
  verifyAuthenticationResponse: vi.fn(),
}));
vi.mock("@simplewebauthn/server", () => sw);

import { MAX_DREAM_CHARS } from "../../../src/worker/api";
import { HOUR, NOW, world } from "./worker-harness";

let w: ReturnType<typeof world>;
beforeEach(() => {
  w = world(sw);
});
const ok = { body: "海の上の学校。先生が猫だった", dreamtOn: "2026-11-26", isPublic: false };

test("AC-1: 書いた夢が GET dreams に出る (本文は前後の空白を落とす)", async () => {
  const cookie = await w.member();
  const r = await w.call("POST", "dreams", { cookie, body: { ...ok, body: "  海の上の学校  " } });
  expect(r.status).toBe(201);
  expect(r.body).toEqual({ id: expect.stringMatching(/^[A-Za-z0-9_-]{1,64}$/) });
  const list = await w.call("GET", "dreams", { cookie });
  expect(list.body).toEqual({
    dreams: [
      {
        id: r.body.id,
        body: "海の上の学校",
        dreamtOn: "2026-11-26",
        isPublic: false,
        createdAt: NOW,
        updatedAt: NOW,
      },
    ],
  });
});

test("AC-2: 規約に同意していなければ、書けず・直せない (403)", async () => {
  const cookie = await w.signUp();
  const r = await w.call("POST", "dreams", { cookie, body: ok });
  expect(r.status).toBe(403);
  expect(r.body).toEqual({ error: "規約に同意していない" });
  expect((await w.call("GET", "dreams", { cookie })).body).toEqual({ dreams: [] });
});

test("AC-3: 個人が分かること (電話・メール・URL・SNS の ID・住所) を含む本文は 400 で、保存しない", async () => {
  const cookie = await w.member();
  for (const [body, kind] of [
    ["090-1234-5678 に電話", "電話番号"],
    ["yume@example.com", "メールアドレス"],
    ["https://example.com", "URL"],
    ["@yume_taro", "SNS の ID"],
    ["東京都新宿区西新宿2-8-1", "住所"],
  ]) {
    const r = await w.call("POST", "dreams", { cookie, body: { ...ok, body } });
    expect(r.status, body).toBe(400);
    expect(r.body).toEqual({ error: `個人が分かること (${kind}) は書けない` });
  }
  const id = await w.dream(cookie, "ふつうの夢");
  const p = await w.call("PATCH", `dreams/${id}`, { cookie, body: { body: "電話は 03-1234-5678" } });
  expect(p.body).toEqual({ error: "個人が分かること (電話番号) は書けない" });
  expect(((await w.call("GET", "dreams", { cookie })).body.dreams as { body: string }[])[0]?.body).toBe(
    "ふつうの夢",
  );
});

test("AC-4: 形の検査: 空・長すぎ・日付の形・公開範囲の型", async () => {
  const cookie = await w.member();
  expect(MAX_DREAM_CHARS).toBe(500);
  for (const body of [
    { ...ok, body: "   " },
    { ...ok, body: "あ".repeat(MAX_DREAM_CHARS + 1) },
    { ...ok, dreamtOn: "2026/11/26" },
    { ...ok, isPublic: "yes" },
    { body: "夢" },
  ]) {
    const r = await w.call("POST", "dreams", { cookie, body });
    expect(r.status).toBe(400);
    expect(r.body).toEqual({ error: "夢の形が違う" });
  }
  expect((await w.call("POST", "dreams", { cookie, body: { ...ok, body: "あ".repeat(500) } })).status).toBe(
    201,
  );
  expect((await w.call("PATCH", "dreams/abc", { cookie, body: {} })).status).toBe(400);
});

test("AC-5: 直す・公開範囲を変える・消す。ほかの人の夢には届かない (404)", async () => {
  const a = await w.member();
  const b = await w.member();
  const id = await w.dream(a, "エレベーターが横に動いた");
  expect((await w.call("PATCH", `dreams/${id}`, { cookie: b, body: { body: "x" } })).status).toBe(404);
  expect((await w.call("DELETE", `dreams/${id}`, { cookie: b })).status).toBe(404);
  expect((await w.call("GET", "dreams", { cookie: b })).body).toEqual({ dreams: [] });
  const p = await w.call("PATCH", `dreams/${id}`, { cookie: a, body: { isPublic: true }, now: NOW + 9 });
  expect(p.body).toEqual({ ok: true });
  const list = (await w.call("GET", "dreams", { cookie: a })).body.dreams as Record<string, unknown>[];
  expect(list[0]).toMatchObject({ isPublic: true, updatedAt: NOW + 9 });
  expect((await w.call("DELETE", `dreams/${id}`, { cookie: a })).body).toEqual({ ok: true });
  expect((await w.call("DELETE", `dreams/${id}`, { cookie: a })).status).toBe(404);
});

test("AC-6: 1 時間に 30 件まで。31 件目は 429、1 時間たてばまた書ける", async () => {
  const cookie = await w.member();
  for (let i = 0; i < 30; i++)
    expect((await w.call("POST", "dreams", { cookie, body: ok, now: NOW + i })).status).toBe(201);
  const r = await w.call("POST", "dreams", { cookie, body: ok, now: NOW + 30 });
  expect(r.status).toBe(429);
  expect(r.body).toEqual({ error: "少し時間をおいてから" });
  expect((await w.call("POST", "dreams", { cookie, body: ok, now: NOW + HOUR + 1 })).status).toBe(201);
});
