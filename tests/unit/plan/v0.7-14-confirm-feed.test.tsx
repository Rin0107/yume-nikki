// @vitest-environment happy-dom
// 計画 v0.7 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 5 [design]: 通報・ミュートの確かめが、ブラウザの既定の confirm() で、アプリのシートになっていない。
// src/Confirm.tsx の確かめのシート (role="alertdialog") を使う。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { button, click, render, setup, tab, teardown, type World } from "./app-harness";

let w: World;
beforeEach(() => {
  w = setup();
});
afterEach(teardown);

const card = (el: Element, id: string) =>
  el.querySelector(`section[aria-label="みんなの夢"] article[data-dream="${id}"]`) as HTMLElement | null;
const ask = (name: string) =>
  document.querySelector(`[role="alertdialog"][aria-label="${name}"]`) as HTMLElement | null;
const menu = async (el: Element, id: string) => {
  await tab(el, "みんなの夢");
  await click(button(card(el, id) as Element, "その他"));
};

test("AC-1: 「通報する」はアプリの確かめ「この夢を通報しますか」を出し、「やめる」なら送らない", async () => {
  const el = await render();
  await menu(el, "p2");
  await click(button(card(el, "p2") as Element, "通報する"));
  expect(confirm).not.toHaveBeenCalled();
  const a = ask("この夢を通報しますか");
  expect(a?.classList.contains("sheet")).toBe(true);
  await click(button(a as Element, "やめる"));
  expect(ask("この夢を通報しますか")).toBeNull();
  expect(w.calls.filter((c) => c.startsWith("POST"))).toEqual([]);
});

test("AC-2: 確かめの「通報する」で送り、その夢が流れから消える", async () => {
  const el = await render();
  await menu(el, "p2");
  await click(button(card(el, "p2") as Element, "通報する"));
  await click(button(ask("この夢を通報しますか") as Element, "通報する"));
  expect(w.calls).toContain("POST dreams/p2/report");
  expect(card(el, "p2")).toBeNull();
});

test("AC-3: 「この人をミュート」は確かめ「この人をミュートしますか」の「ミュートする」で送る", async () => {
  const el = await render();
  await menu(el, "p2");
  await click(button(card(el, "p2") as Element, "この人をミュート"));
  expect(confirm).not.toHaveBeenCalled();
  const a = ask("この人をミュートしますか");
  expect(a).not.toBeNull();
  expect(button(a as Element, "ミュートする")?.classList.contains("danger")).toBe(true);
  await click(button(a as Element, "ミュートする"));
  expect(w.calls).toContain("POST dreams/p2/mute");
});
