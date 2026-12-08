// 計画 v0.10 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 8 [design]: 夢をなおすシートの「この夢を消す」が赤い下線で、見本の控えめな灰色 (--sub・11px) より目立つ。
// 字のボタンの .danger (塗りの .btn.danger でないもの) は、シートの直の子なら --sub の小さな字にする。押したあとの確かめのシートの「消す」は赤のまま。
import { expect, test } from "vitest";
import { prop } from "./v0.7-css";

test("AC-1: .sheet > .danger:not(.btn) は字が --sub、大きさは --fs-xs", () => {
  expect(prop(".sheet > .danger:not(.btn)", "color")).toBe("var(--sub)");
  expect(prop(".sheet > .danger:not(.btn)", "font-size")).toBe("var(--fs-xs)");
});

test("AC-2: 確かめのシートの主のボタン (.btn.danger) は --danger の地のまま", () => {
  expect(prop(".btn.danger", "background")).toBe("var(--danger)");
});
