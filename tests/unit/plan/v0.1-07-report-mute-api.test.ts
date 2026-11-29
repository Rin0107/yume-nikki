// 計画 v0.1 の受け入れテスト (wk が sha256 で固定する。変えない)
// 荒らし対策: 通報 POST /api/dreams/:id/report (3 人の通報で自動で非表示)、
// ミュート POST /api/dreams/:id/mute (その夢を書いた人を自分の流れから消す)、GET /api/mutes、DELETE /api/mutes {handle}。
import { beforeEach, expect, test, vi } from "vitest";

const sw = vi.hoisted(() => ({
  generateRegistrationOptions: vi.fn(async () => ({ challenge: "c" })),
  generateAuthenticationOptions: vi.fn(async () => ({ challenge: "c" })),
  verifyRegistrationResponse: vi.fn(),
  verifyAuthenticationResponse: vi.fn(),
}));
vi.mock("@simplewebauthn/server", () => sw);

import { LIMITS } from "../../../src/worker/db";
import { world } from "./worker-harness";

let w: ReturnType<typeof world>;
beforeEach(() => {
  w = world(sw);
});
const ids = async (cookie: string) =>
  ((await w.call("GET", "feed", { cookie })).body.dreams as { id: string }[]).map((x) => x.id);
const handleOf = async (cookie: string) => (await w.call("GET", "profile", { cookie })).body.handle as string;

test("AC-1: 3 人が通報すると、その夢は流れから消える (同じ人の 2 回目は数えない)", async () => {
  expect(LIMITS.reportsToHide).toBe(3);
  const author = await w.member();
  const id = await w.dream(author, "荒らしの夢", true);
  const [r1, r2, r3] = [await w.member(), await w.member(), await w.member()];
  expect((await w.call("POST", `dreams/${id}/report`, { cookie: r1 })).body).toEqual({ ok: true });
  expect((await w.call("POST", `dreams/${id}/report`, { cookie: r1 })).body).toEqual({ ok: true });
  await w.call("POST", `dreams/${id}/report`, { cookie: r2 });
  expect(await ids(r3)).toEqual([id]);
  await w.call("POST", `dreams/${id}/report`, { cookie: r3 });
  expect(await ids(r3)).toEqual([]);
  expect(w.d1.rows("SELECT hidden FROM dreams")).toEqual([{ hidden: 1 }]);
});

test("AC-2: 通報できるのは公開の夢だけ (非公開・ない夢は 404)。誰が通報したかは書いた人に出ない", async () => {
  const author = await w.member();
  const other = await w.member();
  const secret = await w.dream(author, "ひみつ", false);
  expect((await w.call("POST", `dreams/${secret}/report`, { cookie: other })).status).toBe(404);
  expect((await w.call("POST", "dreams/nope/report", { cookie: other })).status).toBe(404);
  const pub = await w.dream(author, "公開", true);
  await w.call("POST", `dreams/${pub}/report`, { cookie: other });
  const mine = await w.call("GET", "dreams", { cookie: author });
  expect(mine.text).not.toMatch(/report/i);
  expect(mine.text).not.toContain(await handleOf(other));
});

test("AC-3: ミュートすると、その人の夢は自分の流れから全部消える。ほかの人の流れには残る", async () => {
  const a = await w.member();
  const b = await w.member();
  const c = await w.member();
  const b1 = await w.dream(b, "b の夢 1", true);
  const b2 = await w.dream(b, "b の夢 2", true);
  const c1 = await w.dream(c, "c の夢", true);
  expect((await w.call("POST", `dreams/${b1}/mute`, { cookie: a })).body).toEqual({ ok: true });
  expect(await ids(a)).toEqual([c1]);
  expect((await ids(c)).sort()).toEqual([b1, b2, c1].sort());
  expect((await w.call("GET", "mutes", { cookie: a })).body).toEqual({
    mutes: [{ handle: await handleOf(b) }],
  });
});

test("AC-4: 自分はミュートできない (400)。ミュートを外すと戻る", async () => {
  const a = await w.member();
  const b = await w.member();
  const own = await w.dream(a, "自分の夢", true);
  expect((await w.call("POST", `dreams/${own}/mute`, { cookie: a })).status).toBe(400);
  const b1 = await w.dream(b, "b の夢", true);
  await w.call("POST", `dreams/${b1}/mute`, { cookie: a });
  const r = await w.call("DELETE", "mutes", { cookie: a, body: { handle: await handleOf(b) } });
  expect(r.body).toEqual({ ok: true });
  expect((await ids(a)).sort()).toEqual([b1, own].sort());
  expect((await w.call("GET", "mutes", { cookie: a })).body).toEqual({ mutes: [] });
  expect((await w.call("DELETE", "mutes", { cookie: a, body: {} })).status).toBe(400);
});
