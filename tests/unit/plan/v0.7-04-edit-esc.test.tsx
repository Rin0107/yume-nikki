// @vitest-environment happy-dom
// 計画 v0.7 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 5 のバグ: 日記の編集シートが Esc で閉じない (規約のシートは閉じる)。
// 開くと焦点がシートの中に移り、Esc で何も送らずに閉じる。ほかのキーでは閉じない。
import { act } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { click, dialog, render, settle, setup, tab, teardown, type World } from "./app-harness";

let w: World;
beforeEach(() => {
  w = setup();
});
afterEach(teardown);

const key = async (k: string) => {
  await act(async () => {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true }));
  });
  await settle();
};
const open = async (el: Element) => {
  await tab(el, "日記");
  await click(el.querySelector('section[aria-label="日記"] [data-dream="d1"]'));
  return dialog("夢をなおす") as HTMLElement;
};

test("AC-1: 夢を押してシートを開くと、焦点がシートの中にある", async () => {
  const el = await render();
  const s = await open(el);
  expect(s).not.toBeNull();
  expect(s.contains(document.activeElement)).toBe(true);
});

test("AC-2: Esc で何も送らずに閉じる。ほかのキーでは閉じない", async () => {
  const el = await render();
  await open(el);
  await key("a");
  expect(dialog("夢をなおす")).not.toBeNull();
  await key("Escape");
  expect(dialog("夢をなおす")).toBeNull();
  expect(w.calls.filter((c) => /^(PATCH|DELETE)/.test(c))).toEqual([]);
});

test("AC-3: シートの道具は src/useSheet.ts の useSheet (規約のシートと同じ動き)", async () => {
  const mod = await import("../../../src/useSheet");
  expect(typeof mod.useSheet).toBe("function");
});
