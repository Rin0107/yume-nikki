// 計画 v0.1 の受け入れテスト (wk が sha256 で固定する。変えない)
// スタンプ POST /api/dreams/:id/stamps {kind}: 押すと +1、もう一度で取り消し。公開の夢だけ。誰が押したかは本人以外に出さない。
import { beforeEach, expect, test, vi } from "vitest";

const sw = vi.hoisted(() => ({
  generateRegistrationOptions: vi.fn(async () => ({ challenge: "c" })),
  generateAuthenticationOptions: vi.fn(async () => ({ challenge: "c" })),
  verifyRegistrationResponse: vi.fn(),
  verifyAuthenticationResponse: vi.fn(),
}));
vi.mock("@simplewebauthn/server", () => sw);

import { STAMPS } from "../../../src/stamps";
import { HOUR, NOW, world } from "./worker-harness";

let w: ReturnType<typeof world>;
beforeEach(() => {
  w = world(sw);
});
type Item = { id: string; stamps: Record<string, number>; mine: string[] };
const feed = async (cookie: string) => (await w.call("GET", "feed", { cookie })).body.dreams as Item[];
const stamp = (cookie: string, id: string, kind: string, now = NOW) =>
  w.call("POST", `dreams/${id}/stamps`, { cookie, body: { kind }, now });

test("AC-1: スタンプは 4 種類の絵文字 (👀 見たことある・😨 こわい・🌀 ふしぎ・✨ いいな)", () => {
  expect(STAMPS).toEqual([
    { kind: "seen", emoji: "👀", label: "見たことある" },
    { kind: "scary", emoji: "😨", label: "こわい" },
    { kind: "odd", emoji: "🌀", label: "ふしぎ" },
    { kind: "nice", emoji: "✨", label: "いいな" },
  ]);
});

test("AC-2: 押すと数が 1 増えて mine に入り、もう一度押すと元に戻る。違う種類はいくつでも", async () => {
  const a = await w.member();
  const b = await w.member();
  const id = await w.dream(a, "空を泳いだ", true);
  expect((await stamp(b, id, "seen")).body).toEqual({ ok: true, on: true });
  expect((await stamp(b, id, "nice")).body).toEqual({ ok: true, on: true });
  expect((await feed(b))[0]).toMatchObject({
    stamps: { seen: 1, scary: 0, odd: 0, nice: 1 },
    mine: ["seen", "nice"],
  });
  const seenByA = (await feed(a))[0];
  expect(seenByA).toMatchObject({ stamps: { seen: 1, nice: 1 }, mine: [] });
  expect((await stamp(b, id, "seen")).body).toEqual({ ok: true, on: false });
  expect((await feed(b))[0]).toMatchObject({ stamps: { seen: 0, nice: 1 }, mine: ["nice"] });
});

test("AC-3: 非公開・非表示・ない夢には押せない (404)。知らない種類は 400", async () => {
  const a = await w.member();
  const b = await w.member();
  const secret = await w.dream(a, "ひみつ", false);
  expect((await stamp(b, secret, "seen")).status).toBe(404);
  expect((await stamp(b, "nope", "seen")).status).toBe(404);
  const pub = await w.dream(a, "公開", true);
  expect((await stamp(b, pub, "angry")).status).toBe(400);
  w.d1.db.exec(`UPDATE dreams SET hidden = 1 WHERE id = '${pub}'`);
  expect((await stamp(b, pub, "seen")).status).toBe(404);
  expect(w.d1.rows("SELECT * FROM stamps")).toEqual([]);
});

test("AC-4: 規約に同意していなければ押せない (403)。1 時間に 120 回まで (429)", async () => {
  const a = await w.member();
  const id = await w.dream(a, "公開", true);
  const fresh = await w.signUp();
  expect((await stamp(fresh, id, "seen")).status).toBe(403);
  for (let i = 0; i < 120; i++) expect((await stamp(a, id, "odd", NOW + i)).status).toBe(200);
  const r = await stamp(a, id, "odd", NOW + 120);
  expect(r.status).toBe(429);
  expect(r.body).toEqual({ error: "少し時間をおいてから" });
  expect((await stamp(a, id, "odd", NOW + HOUR + 200)).status).toBe(200);
});
