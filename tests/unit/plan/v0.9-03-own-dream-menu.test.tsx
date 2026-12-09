// @vitest-environment happy-dom
// 計画 v0.9 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 7: 自分の夢にも「…」(その他) から「通報する」「この人をミュート」が出て、自分を通報・ミュートできる。
// 自分の夢 (ユーザー名が自分のもの) には「その他」を出さない。ほかの人の夢には今までどおり出す。
// app-harness の自分のユーザー名は「ねむいアザラシ」で、みんなの夢の p1 が自分の夢、p2 がほかの人の夢。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { FEED, button, render, setup, tab, teardown } from "./app-harness";

beforeEach(() => {
  setup();
});
afterEach(teardown);

const card = (el: Element, id: string) =>
  el.querySelector(`section[aria-label="みんなの夢"] article[data-dream="${id}"]`) as HTMLElement;

test("AC-1: 自分の夢 (p1) には「その他」がなく、ほかの人の夢 (p2) にはある", async () => {
  expect(FEED[0]?.handle).toBe("ねむいアザラシ");
  const el = await render();
  await tab(el, "みんなの夢");
  expect(card(el, "p1")).not.toBeNull();
  expect(button(card(el, "p1"), "その他")).toBeUndefined();
  expect(button(card(el, "p2"), "その他")).toBeDefined();
});

test("AC-2: 自分の夢のスタンプは今までどおり押せる", async () => {
  const el = await render();
  await tab(el, "みんなの夢");
  expect(button(card(el, "p1"), "スタンプ")).toBeDefined();
});
