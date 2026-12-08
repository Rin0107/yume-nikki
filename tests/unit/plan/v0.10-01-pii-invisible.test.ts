// 計画 v0.10 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 8 の [security] の続き: 見えない字 (ゼロ幅の空白・ゼロ幅の接合子・語の結合子・BOM・ソフトハイフン) を数字やメールの間に挟むと、
// 検査をすり抜けられる。調べる前に、見えない書式の字 (Unicode の Cf) を消す。見えない字だけの夢も空として断る。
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

test("AC-1: 見えない字を挟んだ電話番号・メールアドレスも止める", () => {
  expect(findPersonalInfo("090​1234​5678")).toBe("電話番号");
  expect(findPersonalInfo("0‍9‍0-1234-5678")).toBe("電話番号");
  expect(findPersonalInfo("090⁠1234⁠5678")).toBe("電話番号");
  expect(findPersonalInfo("090﻿1234﻿5678")).toBe("電話番号");
  expect(findPersonalInfo("yume​@​example.com")).toBe("メールアドレス");
  expect(findPersonalInfo("ab­c@example.com")).toBe("メールアドレス");
});

test("AC-2: 見えない字が入っていても、ふつうの夢の文は止めない", () => {
  expect(findPersonalInfo("海の​上の学校")).toBeNull();
});

let w: ReturnType<typeof world>;
beforeEach(() => {
  w = world(sw);
});

test("AC-3: サーバーは見えない字を挟んだ電話番号を 400 で止める", async () => {
  const cookie = await w.member();
  const r = await w.call("POST", "dreams", {
    cookie,
    body: { body: "090​1234​5678", dreamtOn: "2026-12-08", isPublic: true },
  });
  expect(r.status).toBe(400);
  expect(r.body).toEqual({ error: "個人が分かること (電話番号) は書けない" });
});

test("AC-4: 見えない字と空白だけの夢は 400 で断り、保存しない", async () => {
  const cookie = await w.member();
  const r = await w.call("POST", "dreams", {
    cookie,
    body: { body: " ​​﻿ ", dreamtOn: "2026-12-08", isPublic: false },
  });
  expect(r.status).toBe(400);
  expect((await w.call("GET", "dreams", { cookie })).body).toEqual({ dreams: [] });
});
