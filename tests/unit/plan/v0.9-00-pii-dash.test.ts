// 計画 v0.9 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 7 の [security]: 日本語 IME の既定で打つ全角の電話番号「０９０ー１２３４ー５６７８」(長音の ー で区切る) が
// 端末の検査もサーバーの検査も通り、公開するとみんなの夢に出てしまう。区切りに使われるダッシュの仲間を全部 - とみなす。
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

const PHONES = [
  "０９０ー１２３４ー５６７８", // 長音 U+30FC
  "090ー1234ー5678",
  "０９０－１２３４－５６７８", // 全角ハイフンマイナス U+FF0D
  "090−1234−5678", // マイナス U+2212
  "090‐1234‐5678", // ハイフン U+2010
  "090–1234–5678", // en ダッシュ U+2013
  "090—1234—5678", // em ダッシュ U+2014
  "090―1234―5678", // 水平線 U+2015
  "090ｰ1234ｰ5678", // 半角の長音 U+FF70
  "電話は０３ー１２３４ー５６７８だった",
];

test("AC-1: ダッシュの仲間で区切った電話番号は「電話番号」", () => {
  for (const s of PHONES) expect(findPersonalInfo(s), s).toBe("電話番号");
});

test("AC-2: 長音を使うふつうの夢の文は止めない", () => {
  for (const s of [
    "スーパーで3ー4人と並んだ",
    "ケーキを2025ー2026年ぶん食べた",
    "エレベーターが横に動いた",
    "コーヒーを10杯のんだ",
  ])
    expect(findPersonalInfo(s), s).toBeNull();
});

let w: ReturnType<typeof world>;
beforeEach(() => {
  w = world(sw);
});

test("AC-3: サーバーも、全角の長音で区切った電話番号の夢を 400 で止め、保存しない", async () => {
  const cookie = await w.member();
  const r = await w.call("POST", "dreams", {
    cookie,
    body: { body: "０９０ー１２３４ー５６７８ に電話", dreamtOn: "2026-12-02", isPublic: true },
  });
  expect(r.status).toBe(400);
  expect(r.body).toEqual({ error: "個人が分かること (電話番号) は書けない" });
  expect((await w.call("GET", "dreams", { cookie })).body).toEqual({ dreams: [] });
});
