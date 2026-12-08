// 計画 v0.10 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 8 [design]: 字が全体に見本より小さく (本文 14px・上の段 12px)、画面がさみしい。文字の段を一回り大きくする。
// 段の名前 (--fs-xs〜--fs-xl) は変えず、値だけを変える。design-system.md の「文字」も同じ値にする。
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { prop } from "./v0.7-css";

const WANT: Record<string, string> = {
  "--fs-xs": "0.75rem",
  "--fs-s": "0.8125rem",
  "--fs-m": "0.9375rem",
  "--fs-l": "1.1875rem",
  "--fs-xl": "1.625rem",
};

test("AC-1: style.css の :root の文字の段が新しい値", () => {
  for (const [k, v] of Object.entries(WANT)) expect(prop(":root", k), k).toBe(v);
});

test("AC-2: design-system.md の「文字」の大きさの段も同じ値", () => {
  const md = readFileSync("docs/design-system.md", "utf8");
  for (const [k, v] of Object.entries(WANT)) expect(md, k).toContain(`\`${k}: ${v}\``);
  expect(md).not.toContain("`--fs-m: 0.875rem`");
});
