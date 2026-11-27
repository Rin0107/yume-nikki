// 計画 v0.1 の受け入れテスト (wk が sha256 で固定する。変えない)
// 画面からサーバーを呼ぶ関数 (src/client.ts の api)。答えは zod で検査し、形が違えば止まる。
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api, type Dream, type PublicDream } from "../../../src/client";

let sent: { url: string; method: string; body: unknown }[];
let reply: unknown;
let status: number;

beforeEach(() => {
  sent = [];
  reply = { ok: true };
  status = 200;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: { method?: string; body?: string }) => {
      sent.push({ url, method: init?.method ?? "GET", body: init?.body ? JSON.parse(init.body) : undefined });
      return new Response(JSON.stringify(reply), { status });
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

const DREAM: Dream = {
  id: "d1",
  body: "夢",
  dreamtOn: "2026-11-26",
  isPublic: false,
  createdAt: 1,
  updatedAt: 2,
};
const PUB: PublicDream = {
  id: "p1",
  body: "公開の夢",
  dreamtOn: "2026-11-26",
  handle: "ねむいアザラシ",
  createdAt: 3,
  stamps: { seen: 1, scary: 0, odd: 0, nice: 2 },
  mine: ["nice"],
};

test("AC-1: profile・agree", async () => {
  reply = { handle: "3時のクジラ", agreedVersion: 0, termsVersion: 1 };
  expect(await api.profile()).toEqual(reply);
  reply = { ok: true };
  await api.agree(1);
  expect(sent.map((s) => [s.method, s.url, s.body])).toEqual([
    ["GET", "/api/profile", undefined],
    ["POST", "/api/agree", { version: 1 }],
  ]);
});

test("AC-2: 夢の一覧・書く・直す・消す", async () => {
  reply = { dreams: [DREAM] };
  expect(await api.dreams()).toEqual([DREAM]);
  reply = { id: "d2" };
  expect(await api.addDream({ body: "b", dreamtOn: "2026-11-26", isPublic: true })).toEqual({ id: "d2" });
  reply = { ok: true };
  await api.updateDream("d2", { isPublic: false });
  await api.deleteDream("d2");
  expect(sent.map((s) => [s.method, s.url, s.body])).toEqual([
    ["GET", "/api/dreams", undefined],
    ["POST", "/api/dreams", { body: "b", dreamtOn: "2026-11-26", isPublic: true }],
    ["PATCH", "/api/dreams/d2", { isPublic: false }],
    ["DELETE", "/api/dreams/d2", undefined],
  ]);
});

test("AC-3: 新着の流れ・スタンプ・通報・ミュート", async () => {
  reply = { dreams: [PUB] };
  expect(await api.feed()).toEqual([PUB]);
  expect(await api.feed(123)).toEqual([PUB]);
  reply = { ok: true, on: true };
  expect(await api.stamp("p1", "seen")).toBe(true);
  reply = { ok: true };
  await api.report("p1");
  await api.mute("p1");
  reply = { mutes: [{ handle: "青いまくら" }] };
  expect(await api.mutes()).toEqual([{ handle: "青いまくら" }]);
  reply = { ok: true };
  await api.unmute("青いまくら");
  expect(sent.map((s) => [s.method, s.url, s.body])).toEqual([
    ["GET", "/api/feed", undefined],
    ["GET", "/api/feed?before=123", undefined],
    ["POST", "/api/dreams/p1/stamps", { kind: "seen" }],
    ["POST", "/api/dreams/p1/report", undefined],
    ["POST", "/api/dreams/p1/mute", undefined],
    ["GET", "/api/mutes", undefined],
    ["DELETE", "/api/mutes", { handle: "青いまくら" }],
  ]);
});

test("AC-4: 答えの形が違えば止まる。失敗はサーバーの文で ApiError", async () => {
  reply = { dreams: [{ ...DREAM, isPublic: "no" }] };
  await expect(api.dreams()).rejects.toThrow();
  reply = { dreams: [{ ...PUB, userId: "u1" }] };
  expect(await api.feed()).toEqual([PUB]);
  status = 400;
  reply = { error: "個人が分かること (URL) は書けない" };
  await expect(api.addDream({ body: "x", dreamtOn: "2026-11-26", isPublic: false })).rejects.toMatchObject({
    status: 400,
    message: "個人が分かること (URL) は書けない",
  });
});
