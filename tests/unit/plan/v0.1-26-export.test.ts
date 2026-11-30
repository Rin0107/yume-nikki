// 計画 v0.1 の受け入れテスト (wk が sha256 で固定する。変えない)
// 自分の夢・アカウントはいつでも書き出せる (GET /api/export)。中身は自分の夢 (非公開も) と自分のユーザー名だけ。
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

test("AC-1: 書き出しは { handle, dreams } で、非公開の夢も入る", async () => {
  const a = await w.member();
  const id1 = await w.dream(a, "ひみつの夢", false, NOW);
  const id2 = await w.dream(a, "公開の夢", true, NOW + 1);
  const handle = (await w.call("GET", "profile", { cookie: a })).body.handle;
  const r = await w.call("GET", "export", { cookie: a });
  expect(r.body).toEqual({
    handle,
    dreams: [
      {
        id: id2,
        body: "公開の夢",
        dreamtOn: "2026-11-26",
        isPublic: true,
        createdAt: NOW + 1,
        updatedAt: NOW + 1,
      },
      {
        id: id1,
        body: "ひみつの夢",
        dreamtOn: "2026-11-26",
        isPublic: false,
        createdAt: NOW,
        updatedAt: NOW,
      },
    ],
  });
});

test("AC-2: ほかの人の夢は入らない", async () => {
  const a = await w.member();
  const b = await w.member();
  await w.dream(a, "a の夢", true);
  const r = await w.call("GET", "export", { cookie: b });
  expect(r.body.dreams).toEqual([]);
  expect(r.text).not.toContain("a の夢");
});
