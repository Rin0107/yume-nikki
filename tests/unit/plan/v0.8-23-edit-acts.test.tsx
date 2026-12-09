// @vitest-environment happy-dom
// 計画 v0.8 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 6 [design]: 編集のシートが見本の「やめる | 保存」の横並びと「この夢を消す」ではなく、縦に 保存・やめる・消す が並ぶ。
// 見本 (ui-mock.html 案 D の日記のシート): .acts の中に「やめる」「保存」を横に並べ、その下に小さな「この夢を消す」。
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { readFileSync } from "node:fs";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { button, click, dialog, render, setup, tab, teardown } from "./app-harness";

beforeEach(() => {
  setup();
});
afterEach(teardown);

const open = async () => {
  const el = await render();
  await tab(el, "日記");
  await click(el.querySelector('section[aria-label="日記"] [data-dream="d3"]'));
  return dialog("夢をなおす") as HTMLElement;
};

test("AC-1: .acts の中に「やめる」「保存」がこの順で 2 つだけ並ぶ", async () => {
  const sheet = await open();
  const acts = sheet.querySelector(".acts");
  expect(acts).not.toBeNull();
  expect([...(acts as Element).querySelectorAll("button")].map((b) => b.textContent?.trim())).toEqual([
    "やめる",
    "保存",
  ]);
});

test("AC-2: 消すボタンは .acts の外、そのあとに「この夢を消す」(.danger) として 1 つ", async () => {
  const sheet = await open();
  const del = button(sheet, "この夢を消す");
  expect(del?.classList.contains("danger")).toBe(true);
  expect(del?.closest(".acts")).toBeNull();
  const acts = sheet.querySelector(".acts") as Element;
  expect(acts.compareDocumentPosition(del as Element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(button(sheet, "消す")).toBeUndefined();
});

test("AC-3: style.css の .acts は横並び (display: flex) で、中のボタンは同じ幅 (flex: 1)", () => {
  const css = readFileSync("src/style.css", "utf8");
  expect(css).toMatch(/\.acts\s*\{[^}]*display:\s*flex/);
  expect(css).toMatch(/\.acts\s+(button|>\s*\*|\.btn|\.btn-sub)[^{]*\{[^}]*flex:\s*1/);
});
