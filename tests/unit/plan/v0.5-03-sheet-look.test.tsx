// @vitest-environment happy-dom
// 計画 v0.5 の受け入れテスト (wk が sha256 で固定する。変えない)
// 「夢をなおす」のシートを見本 (ui-mock.html の案 D、日記をタップしたところ) の部品で組む。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { button, click, dialog, render, setup, tab, teardown } from "./app-harness";

beforeEach(() => {
  setup();
});
afterEach(teardown);

test("AC-1: シートは .veil の中の .sheet で、上に .grab。公開範囲は .toggle", async () => {
  const el = await render();
  await tab(el, "日記");
  await click(el.querySelector('button[data-dream="d1"]'));
  const sheet = dialog("夢をなおす") as HTMLElement;
  expect(sheet.classList.contains("sheet")).toBe(true);
  expect(sheet.parentElement?.classList.contains("veil")).toBe(true);
  expect(sheet.firstElementChild?.classList.contains("grab")).toBe(true);
  expect(sheet.querySelector('[role="group"][aria-label="公開範囲"]')?.classList.contains("toggle")).toBe(
    true,
  );
});

test("AC-2: 「保存」は .btn、「やめる」は .btn-sub。見出しは「26日の夢」", async () => {
  const el = await render();
  await tab(el, "日記");
  await click(el.querySelector('button[data-dream="d1"]'));
  const sheet = dialog("夢をなおす") as HTMLElement;
  expect(button(sheet, "保存")?.classList.contains("btn")).toBe(true);
  expect(button(sheet, "やめる")?.classList.contains("btn-sub")).toBe(true);
  expect(sheet.textContent).toContain("26日の夢");
});

test("AC-3: 幕 (.veil) を押すと閉じる", async () => {
  const el = await render();
  await tab(el, "日記");
  await click(el.querySelector('button[data-dream="d1"]'));
  await click(document.querySelector(".veil"));
  expect(dialog("夢をなおす")).toBeNull();
});
