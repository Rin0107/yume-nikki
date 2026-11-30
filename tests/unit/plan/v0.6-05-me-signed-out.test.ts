// 計画 v0.6 の受け入れテスト (wk が sha256 で固定する。変えない)
// ログイン前の最初の読み込みで GET /api/me を 401 にしない (コンソールにエラーが出る。評価 4)。
// ほかの API は今までどおり 401。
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

test("AC-1: Cookie なしの GET me は 200 で signedIn: false", async () => {
  const r = await w.call("GET", "me");
  expect(r.status).toBe(200);
  expect(r.body).toEqual({ signedIn: false });
});

test("AC-2: 古い Cookie でも 200 で signedIn: false", async () => {
  const r = await w.call("GET", "me", { cookie: "__Host-sid=" + "A".repeat(43) });
  expect(r.status).toBe(200);
  expect(r.body).toEqual({ signedIn: false });
});

test("AC-3: ログインしていれば signedIn: true。ログインしていない夢の API は 401 のまま", async () => {
  const a = await w.signUp();
  expect((await w.call("GET", "me", { cookie: a })).body).toEqual({ signedIn: true });
  expect((await w.call("GET", "dreams")).status).toBe(401);
});
