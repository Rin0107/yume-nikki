// 計画 v0.10 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 8 [design]: 押せないときの「同意してはじめる」「日記に残す」が、--acc を半透明にした濁った茶色で、見本の部品から浮く。
// 押せない主のボタンは、薄くするのでなく、--chip の地・--sub の字・--cardline の枠にする。
import { expect, test } from "vitest";
import { prop } from "./v0.7-css";

test("AC-1: .btn:disabled は地が --chip、字が --sub、opacity は 1", () => {
  expect(prop(".btn:disabled", "background")).toBe("var(--chip)");
  expect(prop(".btn:disabled", "color")).toBe("var(--sub)");
  expect(prop(".btn:disabled", "opacity")).toBe("1");
});

test("AC-2: .btn:disabled の枠は --cardline の 1px", () => {
  expect(prop(".btn:disabled", "border")).toBe("1px solid var(--cardline)");
});
