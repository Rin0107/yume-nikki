// @vitest-environment happy-dom
// 計画 v0.9 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 7: みんなの夢の「…」(その他) のシートが Escape で閉じない。背景が暗くならず、下のタブを覆って閉じるまで押せない。
// 夢をなおすシート・規約のシートと同じ形にする: 暗い幕 (.veil) の上の role="dialog" のシート。
// 開くと焦点がシートの中、Esc と幕を押すと何も送らずに閉じる。
import { act } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { button, click, dialog, render, settle, setup, tab, teardown, type World } from "./app-harness";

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
const card = (el: Element, id: string) =>
  el.querySelector(`section[aria-label="みんなの夢"] article[data-dream="${id}"]`) as HTMLElement;
const open = async (el: Element) => {
  await tab(el, "みんなの夢");
  await click(button(card(el, "p2"), "その他"));
  return dialog("その他") as HTMLElement;
};

test("AC-1: 「その他」は暗い幕 (.veil) の上の role=dialog のシートで、焦点がシートの中にある", async () => {
  const el = await render();
  const s = await open(el);
  expect(s).not.toBeNull();
  expect(s.getAttribute("aria-modal")).toBe("true");
  expect(s.classList.contains("sheet")).toBe(true);
  expect(s.parentElement?.classList.contains("veil")).toBe(true);
  expect(s.contains(document.activeElement)).toBe(true);
});

test("AC-2: Esc で何も送らずに閉じ、「その他」の aria-expanded が false に戻る", async () => {
  const el = await render();
  await open(el);
  await key("a");
  expect(dialog("その他")).not.toBeNull();
  await key("Escape");
  expect(dialog("その他")).toBeNull();
  expect(button(card(el, "p2"), "その他")?.getAttribute("aria-expanded")).toBe("false");
  expect(w.calls.filter((c) => c.startsWith("POST"))).toEqual([]);
});

test("AC-3: 幕 (.veil) を押すと閉じる。シートの中を押しても閉じない", async () => {
  const el = await render();
  const s = await open(el);
  await click(s);
  expect(dialog("その他")).not.toBeNull();
  await click(s.parentElement);
  expect(dialog("その他")).toBeNull();
});
