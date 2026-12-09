// @vitest-environment happy-dom
// 計画 v0.5 の受け入れテスト (wk が sha256 で固定する。変えない)
// アカウントのシートを見本 (ui-mock.html の案 D、日記の右上の丸) の部品で組む。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { button, click, dialog, render, setup, tab, teardown } from "./app-harness";

beforeEach(() => {
  setup();
});
afterEach(teardown);

const open = async (el: Element) => {
  await tab(el, "日記");
  const me = el.querySelector('section[aria-label="日記"] button[aria-label="アカウント"]');
  expect(me?.classList.contains("me")).toBe(true);
  expect(me?.closest(".sky")).not.toBeNull();
  await click(me);
  return dialog("アカウント") as HTMLElement;
};

test("AC-1: 右上の丸は .sky の中の .me。シートは .veil の中の .sheet", async () => {
  const el = await render();
  const sheet = await open(el);
  expect(sheet.classList.contains("sheet")).toBe(true);
  expect(sheet.parentElement?.classList.contains("veil")).toBe(true);
});

test("AC-2: 項目は .rows の中に並び、「アカウントを削除」は .danger", async () => {
  const el = await render();
  const sheet = await open(el);
  const rows = sheet.querySelector(".rows") as HTMLElement;
  expect(rows).not.toBeNull();
  expect(button(rows, "ミュートしたユーザー")).toBeDefined();
  expect(button(rows, "ログアウト")).toBeDefined();
  expect(button(rows, "アカウントを削除")?.classList.contains("danger")).toBe(true);
  expect(el.querySelectorAll("[style]").length).toBe(0);
});
