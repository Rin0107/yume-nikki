// 計画 v0.10 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 8 [design]: ボタン・公開範囲の丸ボタンが見本より一回り小さく、起き抜けの指で押しにくい。
// 主と従のボタンは高さ 3rem 以上、公開範囲の丸ボタンは高さ 2.25rem 以上・左右の余白 --sp-3。
import { expect, test } from "vitest";
import { prop } from "./v0.7-css";

test("AC-1: .btn と .btn-sub は min-height: 3rem", () => {
  expect(prop(".btn", "min-height")).toBe("3rem");
  expect(prop(".btn-sub", "min-height")).toBe("3rem");
});

test("AC-2: .toggle button は min-height: 2.25rem、padding は var(--sp-1) var(--sp-3)、字は --fs-m", () => {
  expect(prop(".toggle button", "min-height")).toBe("2.25rem");
  expect(prop(".toggle button", "padding")).toBe("var(--sp-1) var(--sp-3)");
  expect(prop(".toggle", "font-size")).toBe("var(--fs-m)");
});
