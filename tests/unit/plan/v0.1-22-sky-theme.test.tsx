// @vitest-environment happy-dom
// 計画 v0.1 の受け入れテスト (wk が sha256 で固定する。変えない)
// 持ち主: ダークモードを基本、日の出以降は少し明るい日の出の色。夜と夜明けで theme-color も変える。
// 地域はアカウントのシートで選ぶ (端末の中だけに置く)。
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { click, dialog, render, setup, tab, teardown } from "./app-harness";

beforeEach(() => {
  setup();
  const meta = document.createElement("meta");
  meta.name = "theme-color";
  meta.content = "#000000";
  document.head.appendChild(meta);
});
afterEach(() => {
  teardown();
  document.head.querySelector('meta[name="theme-color"]')?.remove();
});

/** 日本時間の y-m-d h:mm (CI は UTC で動くので、時刻は日本時間で決める) */
const jst = (y: number, m: number, d: number, h: number, min: number) => Date.UTC(y, m - 1, d, h - 9, min);
const sky = () => document.documentElement.dataset.sky;
const themeColor = () => document.head.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.content;

test("AC-1: 日の出のあと (7:00 東京) は data-sky=dawn と theme-color #262946", async () => {
  vi.setSystemTime(jst(2026, 11, 26, 7, 0));
  await render();
  expect(sky()).toBe("dawn");
  expect(themeColor()).toBe("#262946");
});

test("AC-2: 日の出の前 (5:00) は data-sky=night と theme-color #11131F", async () => {
  vi.setSystemTime(jst(2026, 11, 26, 5, 0));
  await render();
  expect(sky()).toBe("night");
  expect(themeColor()).toBe("#11131F");
});

test("AC-3: アカウントのシートの「地域」で選ぶと、端末に保存して空の色を計算し直す", async () => {
  vi.setSystemTime(jst(2026, 6, 21, 4, 45));
  const el = await render();
  expect(sky()).toBe("dawn");
  await tab(el, "日記");
  await click(el.querySelector('section[aria-label="日記"] button[aria-label="アカウント"]'));
  const select = dialog("アカウント")?.querySelector(
    'select[aria-label="地域"]',
  ) as unknown as HTMLSelectElement;
  expect(select.value).toBe("tokyo");
  select.value = "naha";
  select.dispatchEvent(new Event("change", { bubbles: true }));
  await click(document.body);
  expect(localStorage.getItem("yume-nikki:region")).toBe('"naha"');
  expect(sky()).toBe("night");
});

test("AC-4: style.css に夜と夜明けの色のトークンがある (モックの案 D の値)", () => {
  const css = readFileSync("src/style.css", "utf8");
  const block = (sel: string) => css.slice(css.indexOf(sel), css.indexOf("}", css.indexOf(sel)));
  expect(css).toContain(':root[data-sky="night"]');
  expect(css).toContain(':root[data-sky="dawn"]');
  expect(block(':root[data-sky="night"]')).toContain("--bg: #11131f");
  expect(block(':root[data-sky="night"]')).toContain("--acc: #f0b48a");
  expect(block(':root[data-sky="dawn"]')).toContain("--acc: #ffddb8");
  for (const stop of ["#262946 0%", "#4a3f63 38%", "#9a6577 72%", "#d9906f 100%"])
    expect(block(':root[data-sky="dawn"]')).toContain(stop);
});
