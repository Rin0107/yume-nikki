// 計画 v0.6 の受け入れテスト (wk が sha256 で固定する。変えない)
// 規約・ポリシーのボタン (.links) は、主のボタンより軽い小さな字の行にする。360px で途中で折り返さない (評価 4 の [design])。
// ボタンの class は .btn-sub のまま (v0.5 の受け入れテスト)。.links > button で上書きする。
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const css = readFileSync("src/style.css", "utf8");
const rule = (sel: string) => {
  const i = css.indexOf(`${sel} {`);
  expect(i, sel).toBeGreaterThanOrEqual(0);
  return css.slice(i, css.indexOf("}", i));
};

test("AC-1: .links は中央に寄せた行", () => {
  expect(rule(".links")).toContain("justify-content: center");
});

test("AC-2: .links > button は枠と地なし・小さな字・折り返さない", () => {
  const r = rule(".links > button");
  expect(r).toContain("border: 0");
  expect(r).toContain("background: none");
  expect(r).toContain("font-size: var(--fs-s)");
  expect(r).toContain("white-space: nowrap");
});

test("AC-3: 2 つのボタンを幅いっぱいに伸ばさない (.links > * の flex: 1 がない)", () => {
  expect(css).not.toMatch(/\.links > \* \{[^}]*flex: 1/);
});
