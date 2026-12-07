// 計画 v0.7 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 5 [design]: アカウントのシートの「地域」がブラウザの既定の select のまま。
// 見本 (案 D の .rows): 行の右に --sub の小さな字で今の値。枠・地・既定の矢印なし、右に「›」の印。
import { expect, test } from "vitest";
import { prop } from "./v0.7-css";

const sel = ".rows > label select";

test("AC-1: 地域の select は既定の見た目を消す (appearance と -webkit-appearance が none)", () => {
  expect(prop(sel, "appearance")).toBe("none");
  expect(prop(sel, "-webkit-appearance")).toBe("none");
});

test("AC-2: 枠と地なし、字は --sub で右寄せ", () => {
  expect(prop(sel, "background")).toBe("transparent");
  expect(prop(sel, "border")).toBe("0");
  expect(prop(sel, "color")).toBe("var(--sub)");
  expect(prop(sel, "text-align")).toBe("right");
});

test("AC-3: 行の右に「›」の印 (.rows > label::after)", () => {
  expect(prop(".rows > label::after", "content")).toBe('"›"');
  expect(prop(".rows > label::after", "color")).toBe("var(--sub)");
});
