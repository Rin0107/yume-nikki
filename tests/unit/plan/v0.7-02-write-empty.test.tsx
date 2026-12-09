// @vitest-environment happy-dom
// 計画 v0.7 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 5 のバグ: 書く画面で空のまま「日記に残す」を押しても何も起きず、知らせもない。
// 文字で説明せず UI で伝える: 何も書いていない (空白だけも) 間は、主のボタンを押せない (disabled)。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { button, click, render, setup, teardown, type, type World } from "./app-harness";

let w: World;
beforeEach(() => {
  w = setup();
});
afterEach(teardown);

const write = (el: Element) => el.querySelector('section[aria-label="書く"]') as HTMLElement;
const area = (el: Element) => write(el).querySelector('textarea[aria-label="夢"]');
const go = (el: Element) => button(write(el), "日記に残す") as HTMLButtonElement;

test("AC-1: 開いたばかり (空) では「日記に残す」を押せない", async () => {
  const el = await render();
  expect(go(el).disabled).toBe(true);
});

test("AC-2: 空白だけでも押せない。一文字書くと押せる", async () => {
  const el = await render();
  await type(area(el), "   ");
  expect(go(el).disabled).toBe(true);
  await type(area(el), "猫");
  expect(go(el).disabled).toBe(false);
});

test("AC-3: 残したあとは欄が空になり、また押せなくなる", async () => {
  const el = await render();
  await type(area(el), "海の上の学校");
  await click(go(el));
  expect(w.calls.some((c) => c.startsWith("POST dreams"))).toBe(true);
  expect((area(el) as HTMLTextAreaElement).value).toBe("");
  expect(go(el).disabled).toBe(true);
});

test("AC-4: 「みんなに公開」でも同じ (空なら「残して公開する」を押せない)", async () => {
  const el = await render();
  await click(button(write(el).querySelector('[aria-label="公開範囲"]') as Element, "みんなに公開"));
  expect((button(write(el), "残して公開する") as HTMLButtonElement).disabled).toBe(true);
});
