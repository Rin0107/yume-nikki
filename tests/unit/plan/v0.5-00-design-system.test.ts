// 計画 v0.5 の受け入れテスト (wk が sha256 で固定する。変えない)
// 見本 (ideas_wakuwaku/00503-yume-nikki/ui-mock.html の「案 D 夜と夜明け」) を
// docs/design-system.md と src/style.css に写す。画面の task より先にやる。
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

// 整形 (Prettier の空白・先頭の 0・大文字小文字) で揺れないよう、空白を詰めて比べる
const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/([^0-9])0\./g, "$1.");
const css = norm(readFileSync("src/style.css", "utf8"));
const md = readFileSync("docs/design-system.md", "utf8");
const block = (sel: string) => {
  const i = css.indexOf(norm(sel));
  expect(i, sel).toBeGreaterThanOrEqual(0);
  return css.slice(i, css.indexOf("}", i));
};

test("AC-1: design-system.md に雛形のコメント (<!--) が残っていない。見本の案 D の名前がある", () => {
  expect(md).not.toContain("<!--");
  expect(md).toContain("夜と夜明け");
});

test('AC-2: 夜の色のトークン (:root[data-sky="night"]) が見本の値', () => {
  const b = block(':root[data-sky="night"]');
  for (const t of [
    "--bg: #11131f",
    "--text: #e3e5f1",
    "--sub: #8d92ac",
    "--acc: #f0b48a",
    "--accink: #11131f",
    "--sheet: #1c1f31",
    "--card: rgba(227, 229, 241, 0.06)",
    "--cardline: rgba(227, 229, 241, 0.11)",
    "--chip: rgba(227, 229, 241, 0.08)",
  ])
    expect(b, t).toContain(norm(t));
});

test('AC-3: 夜明けの色のトークン (:root[data-sky="dawn"]) が見本の値', () => {
  const b = block(':root[data-sky="dawn"]');
  for (const t of [
    "--text: #fff4ec",
    "--sub: #f1d3c6",
    "--acc: #ffddb8",
    "--accink: #3a2a3f",
    "--sheet: #4a3b57",
    "--card: rgba(255, 244, 236, 0.13)",
    "--cardline: rgba(255, 244, 236, 0.2)",
    "--chip: rgba(255, 244, 236, 0.16)",
    "#262946 0%",
    "#4a3f63 38%",
    "#9a6577 72%",
    "#d9906f 100%",
  ])
    expect(b, t).toContain(norm(t));
});

test("AC-4: 地と文字は変数から。ブラウザの既定の色 (Canvas) と明るい既定の配色を使わない。外のフォントを読まない", () => {
  const body = block("body {");
  expect(body).toContain("background:var(--bg)");
  expect(body).toContain("color:var(--text)");
  expect(css).not.toMatch(/:canvas(text)?[;}]/);
  expect(css).not.toContain("color-scheme:lightdark");
  expect(css).not.toContain("fonts.googleapis");
  expect(css).not.toContain("@import");
});

test("AC-5: 角の丸みと危ない操作の色のトークンがある", () => {
  for (const t of [
    "--r-well: 20px",
    "--r-card: 18px",
    "--r-btn: 16px",
    "--r-sheet: 22px",
    "--r-pill: 99px",
    "--danger: #f29b8f",
  ])
    expect(css, t).toContain(norm(t));
});

const PARTS = [
  ".sky",
  ".big",
  ".well",
  ".toggle",
  ".btn",
  ".btn-sub",
  ".item",
  ".badge",
  ".veil",
  ".sheet",
  ".grab",
  ".rows",
  ".me",
  ".stamps",
  ".shelf",
  ".tabs",
  ".field",
  ".notice",
  ".empty",
];

test("AC-6: 部品の class が style.css にあり、design-system.md の「部品」に書いてある", () => {
  for (const p of PARTS) {
    expect(css, p).toMatch(new RegExp(`\\${p}[,:.\\[{>]`));
    expect(md, p).toContain("`" + p + "`");
  }
});

test("AC-7: 動きは prefers-reduced-motion で止める", () => {
  expect(css).toContain("prefers-reduced-motion");
});
