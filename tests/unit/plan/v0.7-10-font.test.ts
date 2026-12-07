// 計画 v0.7 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 5 [design]: 字が見本の Zen Maru Gothic の丸い字ではなく、端末の既定のゴシックになる (Hiragino Maru のない端末)。
// 外から読まない (CSP font-src 'self')。OFL の @fontsource/zen-maru-gothic を repo の依存にして、自分の配信から出す。
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { dependencies: Record<string, string> };
const main = readFileSync("src/main.tsx", "utf8");
const css = readFileSync("src/style.css", "utf8");
const md = readFileSync("docs/design-system.md", "utf8");

test("AC-1: 依存に @fontsource/zen-maru-gothic を版を固定して入れる", () => {
  expect(pkg.dependencies["@fontsource/zen-maru-gothic"]).toMatch(/^\d+\.\d+\.\d+$/);
});

test("AC-2: main.tsx が 400・500・700 の太さを読む", () => {
  for (const w of ["400", "500", "700"])
    expect(main).toContain(`import "@fontsource/zen-maru-gothic/${w}.css";`);
});

test("AC-3: style.css の書体の先頭は Zen Maru Gothic", () => {
  expect(css).toMatch(/font-family:\s*"Zen Maru Gothic",/);
});

test("AC-4: design-system.md の書体の説明が、repo に置いた Zen Maru Gothic になっている", () => {
  expect(md).toContain("@fontsource/zen-maru-gothic");
  expect(md).not.toContain("書体は端末のフォント");
});
