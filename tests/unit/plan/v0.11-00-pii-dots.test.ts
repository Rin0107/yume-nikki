// 計画 v0.11 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 9 の [security]: ドットの仲間 (U+00B7 '·'・U+2022 '•'・U+2219 '∙'・U+2027 '‧' など) で区切った電話番号が
// 端末の検査もサーバーの検査も通り、公開できた。区切りの字を 1 つずつ足すのをやめ、数字と数字のあいだの
// 記号・句読点 (Unicode の P と S) を全部 - とみなす。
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
  "090·1234·5678", // U+00B7 MIDDLE DOT
  "090•1234•5678", // U+2022 BULLET
  "090∙1234∙5678", // U+2219 BULLET OPERATOR
  "090‧1234‧5678", // U+2027 HYPHENATION POINT
  "090⋅1234⋅5678", // U+22C5 DOT OPERATOR
  "090◦1234◦5678", // U+25E6 WHITE BULLET
  "090*1234*5678",
  "090+1234+5678",
  "090|1234|5678",
  "090:1234:5678",
  "090;1234;5678",
  "090♪1234♪5678",
  "090★1234★5678",
  "090 · 1234 · 5678",
  "夢の中で 03·1234·5678 にかけた",
];

test("AC-1: 数字のあいだを記号・句読点で区切った電話番号は「電話番号」", () => {
  for (const s of PHONES) expect(findPersonalInfo(s), s).toBe("電話番号");
});

test("AC-2: 数字に記号が付くふつうの夢の文は止めない", () => {
  for (const s of [
    "コーヒーを1.5杯のんだ",
    "3・4人で走っていた",
    "1·2·3で跳んだ",
    "3+4=7だった",
    "12:30に起きた",
    "2026·12·09の夢",
    "10〜20分だけ眠った",
    "★5のホテルに泊まった",
  ])
    expect(findPersonalInfo(s), s).toBeNull();
});

let w: ReturnType<typeof world>;
beforeEach(() => {
  w = world(sw);
});

test("AC-3: サーバーも、U+00B7 で区切った電話番号の夢を 400 で止め、保存しない", async () => {
  const cookie = await w.member();
  const r = await w.call("POST", "dreams", {
    cookie,
    body: { body: "090·1234·5678 に電話", dreamtOn: "2026-12-09", isPublic: true },
  });
  expect(r.status).toBe(400);
  expect((await w.call("GET", "dreams", { cookie })).body).toEqual({ dreams: [] });
});
