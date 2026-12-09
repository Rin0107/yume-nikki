// 計画 v0.11 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 9 の [security]: 漢数字「〇九〇の一二三四の五六七八」や読み「ゼロキューゼロ 1234 5678」の電話番号が通った。
// 漢数字と、0・8・9 の読み (ゼロ・レイ・マル・ハチ・キュー・キュウ) を数字に直した文でも電話番号を探す。
// 直した文では、数字のあいだの「の」も区切りとみなす。
import { beforeEach, expect, test, vi } from "vitest";

const sw = vi.hoisted(() => ({
  generateRegistrationOptions: vi.fn(async () => ({ challenge: "c" })),
  generateAuthenticationOptions: vi.fn(async () => ({ challenge: "c" })),
  verifyRegistrationResponse: vi.fn(),
  verifyAuthenticationResponse: vi.fn(),
}));
vi.mock("@simplewebauthn/server", () => sw);

import { findPersonalInfo } from "../../../src/pii";
import { world } from "./worker-harness";

test("AC-1: 漢数字の電話番号は「電話番号」", () => {
  for (const s of [
    "〇九〇の一二三四の五六七八",
    "〇九〇・一二三四・五六七八",
    "〇九〇一二三四五六七八",
    "零九〇 一二三四 五六七八",
    "電話は〇三の一二三四の五六七八",
  ])
    expect(findPersonalInfo(s), s).toBe("電話番号");
});

test("AC-2: 読みの交じった電話番号は「電話番号」", () => {
  for (const s of [
    "ゼロキューゼロ 1234 5678",
    "ゼロキュウゼロ-1234-5678",
    "ゼロハチゼロ1234 5678",
    "マルキューマル・1234・5678",
  ])
    expect(findPersonalInfo(s), s).toBe("電話番号");
});

test("AC-3: 漢数字や読みを含むふつうの夢の文は止めない", () => {
  for (const s of [
    "一二三と数えて眠った",
    "ゼロから始まる夢",
    "ハチが三匹飛んでいた",
    "四月一日に五人で海へ行った",
    "〇〇さんに会った",
    "キューピーが十二匹いた",
    "一度も二度も三度も落ちた",
  ])
    expect(findPersonalInfo(s), s).toBeNull();
});

let w: ReturnType<typeof world>;
beforeEach(() => {
  w = world(sw);
});

test("AC-4: サーバーも、漢数字の電話番号の夢を 400 で止める", async () => {
  const cookie = await w.member();
  const r = await w.call("POST", "dreams", {
    cookie,
    body: { body: "〇九〇の一二三四の五六七八", dreamtOn: "2026-12-09", isPublic: true },
  });
  expect(r.status).toBe(400);
  expect((await w.call("GET", "dreams", { cookie })).body).toEqual({ dreams: [] });
});
