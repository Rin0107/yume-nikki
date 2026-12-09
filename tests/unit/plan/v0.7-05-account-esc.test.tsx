// @vitest-environment happy-dom
// 計画 v0.7 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 5 のバグ: アカウントのシートが Esc で閉じない。開くと焦点がシートの中、Esc で閉じる。
import { act } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { click, dialog, render, settle, setup, tab, teardown } from "./app-harness";

beforeEach(() => {
  setup();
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
  await click(el.querySelector('section[aria-label="日記"] button[aria-label="アカウント"]'));
  return dialog("アカウント") as HTMLElement;
};

test("AC-1: 右上の丸でシートを開くと、焦点がシートの中にある", async () => {
  const el = await render();
  const s = await open(el);
  expect(s.contains(document.activeElement)).toBe(true);
});

test("AC-2: Esc で閉じる。ほかのキーでは閉じない", async () => {
  const el = await render();
  await open(el);
  await key("Enter");
  expect(dialog("アカウント")).not.toBeNull();
  await key("Escape");
  expect(dialog("アカウント")).toBeNull();
});
