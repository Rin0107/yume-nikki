// 計画 v0.7 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 5 [design]: 夜明けのとき、下のタブの帯が別のグラデーションで描かれ、本文の空との間に継ぎ目が見える。
// 空のグラデーションは画面に固定した 1 枚 (body::before) に描き、タブは地を塗らずに透かしてぼかす。
// (iPhone の Safari は background-attachment: fixed を無視するので、それに頼らない)
import { expect, test } from "vitest";
import { prop } from "./v0.7-css";

test("AC-1: body::before が画面に固定した空 (position: fixed・inset: 0・z-index: -1・background: var(--bg))", () => {
  expect(prop("body::before", "content")).toBe('""');
  expect(prop("body::before", "position")).toBe("fixed");
  expect(prop("body::before", "inset")).toBe("0");
  expect(prop("body::before", "z-index")).toBe("-1");
  expect(prop("body::before", "background")).toBe("var(--bg)");
  expect(prop("body::before", "pointer-events")).toBe("none");
});

test("AC-2: .tabs は地を塗らない (transparent) で、後ろをぼかす (backdrop-filter と -webkit- の両方)", () => {
  expect(prop(".tabs", "background")).toBe("transparent");
  expect(prop(".tabs", "backdrop-filter")).toMatch(/^blur\(/);
  expect(prop(".tabs", "-webkit-backdrop-filter")).toMatch(/^blur\(/);
});
