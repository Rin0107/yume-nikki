// 計画 v0.11 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 9 [design]: 下のタブの下敷きが半透明 (--sheet、opacity 0.94) で夢の本文が透けて見え、夜明けの空ではタブが紫の帯になって空を途中で切る。
// 見本 (ui-mock.html 案 D) のタブは画面と同じ空の上にある。下敷きを --sheet でなく空そのもの (--bg を画面に固定して描く) にし、塗りつぶす。
// v0.10-04 の AC-2 (下敷きは --sheet) はこの task で入れ替える。
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { prop } from "./v0.7-css";

test("AC-1: .tabs::before の地は空そのもの (var(--bg)、画面に固定) で、透けない (opacity なしか 1)", () => {
  expect(prop(".tabs::before", "background")).toBe("var(--bg)");
  expect(prop(".tabs::before", "background-attachment")).toBe("fixed");
  const o = prop(".tabs::before", "opacity");
  expect(o === undefined || Number(o) === 1).toBe(true);
});

test("AC-2: 下敷きの形は前のまま (content・absolute・inset 0・z-index -1)", () => {
  expect(prop(".tabs::before", "content")).toBe('""');
  expect(prop(".tabs::before", "position")).toBe("absolute");
  expect(prop(".tabs::before", "inset")).toBe("0");
  expect(prop(".tabs::before", "z-index")).toBe("-1");
});

test("AC-3: design-system.md は、タブの下敷きが空 (--bg) だと書き、--sheet の下敷きとは書かない", () => {
  const md = readFileSync("docs/design-system.md", "utf8");
  expect(md).not.toContain("--sheet の下敷き");
  expect(md).toMatch(/\.tabs::before[^\n]*--bg/);
});

test("AC-4: v0.10-04 の受け入れテストは、下敷きの色を --bg として見る", () => {
  const t = readFileSync("tests/unit/plan/v0.10-04-tabs-underlay.test.ts", "utf8");
  expect(t).not.toContain('toBe("var(--sheet)")');
});
