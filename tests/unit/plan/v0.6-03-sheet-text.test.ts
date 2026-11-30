// 計画 v0.6 の受け入れテスト (wk が sha256 で固定する。変えない)
// 規約・ポリシーのシートの文: 箇条書きの既定の点と字下げを消し、見出しと文の間をつめる (評価 4 の [design])。
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const css = readFileSync("src/style.css", "utf8");
const rule = (sel: string) => {
  const i = css.indexOf(`${sel} {`);
  expect(i, sel).toBeGreaterThanOrEqual(0);
  return css.slice(i, css.indexOf("}", i));
};

test("AC-1: .sheet ul は点なし・字下げなし・外の余白なし", () => {
  const r = rule(".sheet ul");
  expect(r).toContain("list-style: none");
  expect(r).toContain("padding: 0");
  expect(r).toContain("margin: 0");
});

test("AC-2: .sheet h3 は外の余白なしで、字は --fs-m", () => {
  const r = rule(".sheet h3");
  expect(r).toContain("margin: 0");
  expect(r).toContain("font-size: var(--fs-m)");
});

test("AC-3: .sheet li の間は --sp-0 (トークンの値だけ)", () => {
  const r = rule(".sheet li + li");
  expect(r).toContain("margin-top: var(--sp-0)");
});
