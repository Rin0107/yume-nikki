// @vitest-environment happy-dom
// 計画 v0.7 の受け入れテスト (wk が sha256 で固定する。変えない)
// 見本の夢にもスタンプを押して共感を試せる。押すと +1 で色が付き、もう一度押すと取り消し。
// 見本のスタンプは画面の中だけで数え、サーバーには送らない (見本はサーバーにない)。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { button, click, render, setup, tab, teardown, type World } from "./app-harness";

let w: World;
beforeEach(() => {
  w = setup();
  w.routes.feed = () => [200, { dreams: [] }];
});
afterEach(teardown);

const first = (el: Element) =>
  el.querySelector('section[aria-label="みんなの夢"] article[data-sample]') as HTMLElement;
const count = (c: Element, kind: string) => {
  const b = c.querySelector(`.stamps [data-stamp="${kind}"]`);
  return b ? Number((b.textContent ?? "").replace(/\D/g, "")) : 0;
};

test("AC-1: 見本の夢の「＋」で棚が開き、「いいな」を押すと +1 で色が付く。サーバーには送らない", async () => {
  const el = await render();
  await tab(el, "みんなの夢");
  const before = count(first(el), "nice");
  await click(button(first(el), "スタンプ"));
  const shelf = first(el).querySelector('[role="group"][aria-label="スタンプを選ぶ"]') as HTMLElement;
  expect(shelf).not.toBeNull();
  await click(button(shelf, "いいな"));
  expect(count(first(el), "nice")).toBe(before + 1);
  expect(first(el).querySelector('.stamps [data-stamp="nice"]')?.getAttribute("aria-pressed")).toBe("true");
  expect(w.calls.filter((c) => c.startsWith("POST") || c.includes("sample"))).toEqual([]);
});

test("AC-2: 押したスタンプをもう一度押すと取り消す", async () => {
  const el = await render();
  await tab(el, "みんなの夢");
  const before = count(first(el), "odd");
  await click(button(first(el), "スタンプ"));
  await click(button(first(el).querySelector(".shelf") as Element, "ふしぎ"));
  await click(first(el).querySelector('.stamps [data-stamp="odd"]'));
  expect(count(first(el), "odd")).toBe(before);
  const b = first(el).querySelector('.stamps [data-stamp="odd"]');
  if (b) expect(b.getAttribute("aria-pressed")).toBe("false");
  expect(w.calls.filter((c) => c.startsWith("POST"))).toEqual([]);
});

test("AC-3: 見本には最初からいくつかスタンプの数が出ている (流れがにぎやかに見える)", async () => {
  const el = await render();
  await tab(el, "みんなの夢");
  const all = [...el.querySelectorAll('section[aria-label="みんなの夢"] article[data-sample]')];
  const withStamps = all.filter((a) => a.querySelectorAll(".stamps [data-stamp]").length > 0);
  expect(withStamps.length).toBeGreaterThanOrEqual(3);
});
