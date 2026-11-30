// 計画 v0.5 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 3 (2026-11-30): 規約に同意する前でも形の検査が先に走り、形が違う入力に 403 ではなく 400 を返していた。
// 書く API は、同意の確認をいちばん先にする (同意していない人には中身の検査の結果も返さない)。
import { beforeEach, expect, test, vi } from "vitest";

const sw = vi.hoisted(() => ({
  generateRegistrationOptions: vi.fn(async () => ({ challenge: "c" })),
  generateAuthenticationOptions: vi.fn(async () => ({ challenge: "c" })),
  verifyRegistrationResponse: vi.fn(),
  verifyAuthenticationResponse: vi.fn(),
}));
vi.mock("@simplewebauthn/server", () => sw);

import { world } from "./worker-harness";

let w: ReturnType<typeof world>;
beforeEach(() => {
  w = world(sw);
});

test("AC-1: 同意していない人が形の違う夢を送っても 403", async () => {
  const cookie = await w.signUp();
  for (const body of [
    {},
    { body: "" },
    { body: "電話 090-1234-5678", dreamtOn: "2026-11-26", isPublic: false },
  ]) {
    const r = await w.call("POST", "dreams", { cookie, body });
    expect(r.status, JSON.stringify(body)).toBe(403);
    expect(r.body).toEqual({ error: "規約に同意していない" });
  }
});

test("AC-2: 同意していない人の PATCH も、形の検査より先に 403", async () => {
  const cookie = await w.signUp();
  const r = await w.call("PATCH", "dreams/abc", { cookie, body: {} });
  expect(r.status).toBe(403);
});

test("AC-3: 同意していない人のスタンプ・通報・ミュートも 403", async () => {
  const cookie = await w.signUp();
  expect((await w.call("POST", "dreams/abc/stamps", { cookie, body: {} })).status).toBe(403);
  expect((await w.call("POST", "dreams/abc/report", { cookie, body: {} })).status).toBe(403);
  expect((await w.call("POST", "dreams/abc/mute", { cookie, body: {} })).status).toBe(403);
});
