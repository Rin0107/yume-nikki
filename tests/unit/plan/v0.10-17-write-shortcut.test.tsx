// @vitest-environment happy-dom
// 計画 v0.10 の受け入れテスト (wk が sha256 で固定する。変えない)
// 体験の核 1「起き抜けに最短で残せる」: 外付けのキーボードや PC では、書く欄で ⌘+Enter / Ctrl+Enter を押すと、ボタンと同じに残す。
// Enter だけでは送らない (改行)。字がないときや送っている間は何もしない。
import { act } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { render, setup, teardown, type, type World } from "./app-harness";

let w: World;
beforeEach(() => {
  w = setup();
});
afterEach(teardown);

const area = (el: Element) =>
  el.querySelector('section[aria-label="書く"] textarea[aria-label="夢"]') as HTMLTextAreaElement;
const press = async (t: Element, init: KeyboardEventInit) => {
  await act(async () => {
    t.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true, ...init }));
  });
  for (let i = 0; i < 8; i++) await act(async () => {});
};
const posts = () => w.calls.filter((c) => c.startsWith("POST dreams"));

test("AC-1: ⌘+Enter で残す (自分だけ)", async () => {
  const el = await render();
  await type(area(el), "なんか駅で走ってた");
  await press(area(el), { metaKey: true });
  expect(posts()).toEqual([
    'POST dreams {"body":"なんか駅で走ってた","dreamtOn":"2026-11-26","isPublic":false}',
  ]);
  expect(area(el).value).toBe("");
});

test("AC-2: Ctrl+Enter でも残す", async () => {
  const el = await render();
  await type(area(el), "猫の先生");
  await press(area(el), { ctrlKey: true });
  expect(posts().length).toBe(1);
});

test("AC-3: Enter だけでは送らない。字がないときの ⌘+Enter も送らない", async () => {
  const el = await render();
  await type(area(el), "猫の先生");
  await press(area(el), {});
  expect(posts()).toEqual([]);
  await type(area(el), "   ");
  await press(area(el), { metaKey: true });
  expect(posts()).toEqual([]);
});
