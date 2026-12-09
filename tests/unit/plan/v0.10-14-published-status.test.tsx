// @vitest-environment happy-dom
// 計画 v0.10 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 8: 「残して公開する」を押しても、知らせは「日記に残しました」だけで、みんなの夢に出たことが伝わらない。
// 公開して残したときの知らせは「残して公開しました」。自分だけのときは今までどおり「日記に残しました」(v0.1-11)。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { button, click, render, setup, teardown, type, type World } from "./app-harness";

let w: World;
beforeEach(() => {
  w = setup();
});
afterEach(teardown);

const screen = (el: Element) => el.querySelector('section[aria-label="書く"]') as HTMLElement;

test("AC-1: みんなに公開で残すと、知らせは「残して公開しました」", async () => {
  const el = await render();
  await type(screen(el).querySelector('textarea[aria-label="夢"]'), "海の上の学校");
  await click(button(screen(el), "みんなに公開"));
  await click(button(screen(el), "残して公開する"));
  expect(w.calls).toContain('POST dreams {"body":"海の上の学校","dreamtOn":"2026-11-26","isPublic":true}');
  expect(screen(el).querySelector('[role="status"]')?.textContent).toBe("残して公開しました");
});

test("AC-2: 自分だけで残すと「日記に残しました」のまま", async () => {
  const el = await render();
  await type(screen(el).querySelector('textarea[aria-label="夢"]'), "海の上の学校");
  await click(button(screen(el), "日記に残す"));
  expect(screen(el).querySelector('[role="status"]')?.textContent).toBe("日記に残しました");
});
