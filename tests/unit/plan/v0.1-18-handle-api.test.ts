// 計画 v0.1 の受け入れテスト (wk が sha256 で固定する。変えない)
// ユーザー名を変える PATCH /api/profile {handle}。本名を求めない。個人が分かることは使えない。他人と同じ名前は 409。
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
const patch = (cookie: string, handle: unknown) => w.call("PATCH", "profile", { cookie, body: { handle } });

test("AC-1: 変えると profile と、公開の夢のユーザー名が変わる (前後の空白は落とす)", async () => {
  const a = await w.member();
  await w.dream(a, "空を泳いだ", true);
  expect((await patch(a, "  夜ふかしのペンギン ")).body).toEqual({ ok: true });
  expect((await w.call("GET", "profile", { cookie: a })).body.handle).toBe("夜ふかしのペンギン");
  const feed = (await w.call("GET", "feed", { cookie: a })).body.dreams as { handle: string }[];
  expect(feed[0]?.handle).toBe("夜ふかしのペンギン");
});

test("AC-2: 1〜20 文字。空・長すぎ・改行・文字でないものは 400", async () => {
  const a = await w.member();
  for (const h of ["", "   ", "あ".repeat(21), "よる\nふかし", 3, null]) {
    const r = await patch(a, h);
    expect(r.status, String(h)).toBe(400);
    expect(r.body).toEqual({ error: "ユーザー名の形が違う" });
  }
  expect((await patch(a, "あ".repeat(20))).status).toBe(200);
});

test("AC-3: 個人が分かること (メール・SNS の ID など) は 400", async () => {
  const a = await w.member();
  const r = await patch(a, "@yume_taro");
  expect(r.status).toBe(400);
  expect(r.body).toEqual({ error: "個人が分かること (SNS の ID) は書けない" });
});

test("AC-4: ほかの人が使っている名前は 409。自分の今の名前にするのはよい", async () => {
  const a = await w.member();
  const b = await w.member();
  const hb = (await w.call("GET", "profile", { cookie: b })).body.handle as string;
  const ha = (await w.call("GET", "profile", { cookie: a })).body.handle as string;
  const r = await patch(a, hb);
  expect(r.status).toBe(409);
  expect(r.body).toEqual({ error: "その名前はもう使われている" });
  expect((await patch(a, ha)).status).toBe(200);
});
