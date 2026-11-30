// 計画 v0.6 の受け入れテスト (wk が sha256 で固定する。変えない)
// 名前を送らずに登録を始めたときも、既定の名前は「夢日記」。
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
  sw.generateRegistrationOptions.mockClear();
});

test("AC-2: 名前なしの auth/register/options は userName「夢日記」で作る", async () => {
  const r = await w.call("POST", "auth/register/options", { body: {} });
  expect(r.status).toBe(200);
  const calls = sw.generateRegistrationOptions.mock.calls as unknown as [{ userName: string }][];
  const arg = calls.at(-1)?.[0];
  expect(arg?.userName).toBe("夢日記");
});
