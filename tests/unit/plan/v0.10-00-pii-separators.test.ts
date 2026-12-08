// 計画 v0.10 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 8 の [security]: 中黒・ドット・波ダッシュなどで区切った電話番号「090・1234・5678」「090.1234.5678」「090〜1234〜5678」が
// 端末の検査もサーバーの検査も通り、公開するとほかの人のみんなの夢に出る。数字と数字のあいだの区切りの記号を全部 - とみなす。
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
  "090・1234・5678", // 中黒 U+30FB
  "090･1234･5678", // 半角の中黒 U+FF65
  "090.1234.5678",
  "０９０．１２３４．５６７８", // 全角のピリオド
  "090〜1234〜5678", // 波ダッシュ U+301C
  "090～1234～5678", // 全角のチルダ U+FF5E
  "090~1234~5678",
  "090/1234/5678",
  "090／1234／5678",
  "090_1234_5678",
  "090,1234,5678",
  "090、1234、5678",
  "090 ・ 1234 ・ 5678",
  "電話は03・1234・5678だった",
];

test("AC-1: 中黒・ドット・波ダッシュ・スラッシュ・下線・読点で区切った電話番号は「電話番号」", () => {
  for (const s of PHONES) expect(findPersonalInfo(s), s).toBe("電話番号");
});

test("AC-2: 数字に記号が付くふつうの夢の文は止めない", () => {
  for (const s of [
    "コーヒーを1.5杯のんだ",
    "3・4人で走っていた",
    "2026.12.08の夢",
    "10〜20分だけ眠った",
    "1/2の確率で落ちる",
    "テストで100点、2位だった",
  ])
    expect(findPersonalInfo(s), s).toBeNull();
});

let w: ReturnType<typeof world>;
beforeEach(() => {
  w = world(sw);
});

test("AC-3: サーバーも、中黒で区切った電話番号の夢を 400 で止め、保存しない", async () => {
  const cookie = await w.member();
  const r = await w.call("POST", "dreams", {
    cookie,
    body: { body: "090・1234・5678 に電話", dreamtOn: "2026-12-08", isPublic: true },
  });
  expect(r.status).toBe(400);
  expect(r.body).toEqual({ error: "個人が分かること (電話番号) は書けない" });
  expect((await w.call("GET", "dreams", { cookie })).body).toEqual({ dreams: [] });
});
