// 計画 v0.10 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 8 [design]: 下のタブの地が透けていて、スクロールすると夢の本文や「見本」の札がタブの文字と重なって読める。
// タブそのものは透かしたまま (v0.7-07、空の継ぎ目を出さない) にして、後ろに --sheet の色の下敷き (.tabs::before) を敷く。
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { prop } from "./v0.7-css";

test("AC-1: .tabs::before がタブの全体に敷かれた下敷き (content・position: absolute・inset: 0・z-index: -1)", () => {
  expect(prop(".tabs::before", "content")).toBe('""');
  expect(prop(".tabs::before", "position")).toBe("absolute");
  expect(prop(".tabs::before", "inset")).toBe("0");
  expect(prop(".tabs::before", "z-index")).toBe("-1");
  expect(prop(".tabs::before", "pointer-events")).toBe("none");
});

test("AC-2: 下敷きの色は --sheet で、ほぼ塗りつぶす (opacity 0.9 以上)", () => {
  expect(prop(".tabs::before", "background")).toBe("var(--sheet)");
  expect(Number(prop(".tabs::before", "opacity"))).toBeGreaterThanOrEqual(0.9);
});

test("AC-3: .tabs は isolation: isolate (下敷きがタブの後ろに収まる)", () => {
  expect(prop(".tabs", "isolation")).toBe("isolate");
});

test("AC-4: design-system.md の --bg の行から「タブは地を塗らず透かす」をなくし、下敷きのことを書く", () => {
  const md = readFileSync("docs/design-system.md", "utf8");
  expect(md).not.toContain("タブは地を塗らず透かす");
  expect(md).toContain(".tabs::before");
});
