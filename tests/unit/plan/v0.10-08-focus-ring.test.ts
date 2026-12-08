// 計画 v0.10 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 8 [design]: 入力欄と探す欄にフォーカスすると、橙の外の輪 (:focus-visible の outline) と中の枠 (border) で縁が二重になる。
// .field は枠の色 (--acc) でフォーカスを見せるので、.field 自身と中の入力の outline を消す。書く欄 (.well) も枠の色で見せる。
import { expect, test } from "vitest";
import { prop } from "./v0.7-css";

test("AC-1: .field:focus-visible と .field input:focus-visible は outline: none", () => {
  expect(prop(".field:focus-visible", "outline")).toBe("none");
  expect(prop(".field input:focus-visible", "outline")).toBe("none");
});

test("AC-2: .field:focus と .well:focus は枠を --acc にする", () => {
  expect(prop(".field:focus", "border-color")).toBe("var(--acc)");
  expect(prop(".well:focus", "border-color")).toBe("var(--acc)");
});

test("AC-3: .well:focus-visible も outline: none", () => {
  expect(prop(".well:focus-visible", "outline")).toBe("none");
});
