// @vitest-environment happy-dom
// 計画 v0.7 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 5 のバグ: 日記で探して何も見つからないとき、一覧がただ空になり「見つかりません」も出ない。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { render, setup, tab, teardown, type } from "./app-harness";

beforeEach(() => {
  setup();
});
afterEach(teardown);

const diary = (el: Element) => el.querySelector('section[aria-label="日記"]') as HTMLElement;

test("AC-1: 当てはまる夢がなければ .empty に「見つかりません」。探す欄は残る", async () => {
  const el = await render();
  await tab(el, "日記");
  await type(diary(el).querySelector('input[aria-label="探す"]'), "ペンギン");
  expect(diary(el).querySelectorAll("[data-dream]").length).toBe(0);
  expect(diary(el).querySelector(".empty")?.textContent?.trim()).toBe("見つかりません");
  expect(diary(el).querySelector('input[aria-label="探す"]')).not.toBeNull();
});

test("AC-2: 当てはまる夢があるときは「見つかりません」を出さない", async () => {
  const el = await render();
  await tab(el, "日記");
  await type(diary(el).querySelector('input[aria-label="探す"]'), "駅");
  expect(diary(el).querySelectorAll("[data-dream]").length).toBe(1);
  expect(diary(el).textContent).not.toContain("見つかりません");
});
