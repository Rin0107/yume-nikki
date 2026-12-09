// @vitest-environment happy-dom
// 計画 v0.10 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 8 の弱点 (わくわく): スタンプを押しても数が変わるだけで、共感した手応えがない。
// design-system.md の動き「スタンプを押したときの弾み (.pop)」を使う: 押して付いたスタンプの丸に class pop を付ける (取り消したときは付けない)。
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
  el.querySelector(`section[aria-label="みんなの夢"] article[data-dream="${id}"]`) as HTMLElement;

test("AC-1: 棚から「ふしぎ」を押すと、付いた 🌀 の丸 (data-stamp=odd) に class pop が付く", async () => {
  w.routes["dreams/p2/stamps"] = () => [200, { ok: true, on: true }];
  const el = await render();
  await tab(el, "みんなの夢");
  await click(button(card(el, "p2"), "スタンプ"));
  const shelf = card(el, "p2").querySelector('[role="group"][aria-label="スタンプを選ぶ"]') as HTMLElement;
  await click(button(shelf, "ふしぎ"));
  const odd = card(el, "p2").querySelector('.stamps [data-stamp="odd"]');
  expect(odd).not.toBeNull();
  expect(odd?.classList.contains("pop")).toBe(true);
});

test("AC-2: 見本の夢でも、押したスタンプの丸に pop が付く", async () => {
  w.routes.feed = () => [200, { dreams: [] }];
  const el = await render();
  await tab(el, "みんなの夢");
  const c = el.querySelector("article[data-sample]") as HTMLElement;
  await click(button(c, "スタンプ"));
  const shelf = c.querySelector('[role="group"][aria-label="スタンプを選ぶ"]') as HTMLElement;
  await click(button(shelf, "いいな"));
  expect(c.querySelector('.stamps [data-stamp="nice"]')?.classList.contains("pop")).toBe(true);
});

test("AC-3: 開いたときのスタンプの丸には pop が付いていない", async () => {
  const el = await render();
  await tab(el, "みんなの夢");
  expect(card(el, "p1").querySelectorAll(".stamps .pop").length).toBe(0);
});
