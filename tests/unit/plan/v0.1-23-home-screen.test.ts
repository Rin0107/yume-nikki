// 計画 v0.1 の受け入れテスト (wk が sha256 で固定する。変えない)
// 持ち主: ホームに追加したら iPhone のアプリのように (最初の版から)。名前は「夢日記」、地の色は夜の色。
// 中身はステータスバーとホームバーに重ならない (env(safe-area-inset-*))。下のタブはホームバーの上に置く。
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const html = readFileSync("index.html", "utf8");
const meta = (name: string) => html.match(new RegExp(`<meta name="${name}" content="([^"]*)"`))?.[1];

test("AC-1: manifest の名前は「夢日記」、地の色と theme_color は夜の色 #11131F、standalone", () => {
  const m = JSON.parse(readFileSync("public/manifest.webmanifest", "utf8")) as Record<string, unknown>;
  expect(m.name).toBe("夢日記");
  expect(m.short_name).toBe("夢日記");
  expect(m.display).toBe("standalone");
  expect(m.start_url).toBe("./");
  expect(m.scope).toBe("./");
  expect(m.background_color).toBe("#11131F");
  expect(m.theme_color).toBe("#11131F");
});

test("AC-2: index.html の題・ホーム画面の名前・theme-color", () => {
  expect(html).toContain("<title>夢日記</title>");
  expect(meta("apple-mobile-web-app-title")).toBe("夢日記");
  expect(meta("apple-mobile-web-app-capable")).toBe("yes");
  expect(meta("apple-mobile-web-app-status-bar-style")).toBe("black-translucent");
  expect(meta("theme-color")).toBe("#11131F");
  expect(meta("viewport")).toContain("viewport-fit=cover");
});

test("AC-3: 下のタブ (.tabs) は下に固定し、ホームバーの分 (safe-area-inset-bottom) をあける。上はステータスバーの分", () => {
  const css = readFileSync("src/style.css", "utf8");
  const rule = (sel: string) => {
    const i = css.indexOf(`${sel} {`);
    expect(i, sel).toBeGreaterThanOrEqual(0);
    return css.slice(i, css.indexOf("}", i));
  };
  expect(rule(".tabs")).toContain("position: fixed");
  expect(rule(".tabs")).toContain("bottom: 0");
  expect(rule(".tabs")).toContain("env(safe-area-inset-bottom)");
  expect(rule("main")).toContain("env(safe-area-inset-top)");
  expect(rule("main")).toContain("env(safe-area-inset-left)");
  expect(rule("main")).toContain("env(safe-area-inset-right)");
});
