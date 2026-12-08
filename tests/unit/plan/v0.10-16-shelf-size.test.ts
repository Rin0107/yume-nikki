// 計画 v0.10 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 8: スタンプの棚の絵文字のボタンが 30px で、スマホの指では押しにくい (押し間違えると共感が別の気持ちになる)。
// 棚のボタンは 40px の丸、間は 4px。夢の下のスタンプの丸と ＋ も押せる高さ (min-height: 28px) にする。
import { expect, test } from "vitest";
import { prop } from "./v0.7-css";

test("AC-1: .shelf button は 40px の丸", () => {
  expect(prop(".shelf button", "width")).toBe("40px");
  expect(prop(".shelf button", "height")).toBe("40px");
  expect(prop(".shelf button", "border-radius")).toBe("50%");
});

test("AC-2: .shelf の間は 4px", () => {
  expect(prop(".shelf", "gap")).toBe("4px");
});

test("AC-3: .stamps button は min-height: 28px", () => {
  expect(prop(".stamps button", "min-height")).toBe("28px");
});
