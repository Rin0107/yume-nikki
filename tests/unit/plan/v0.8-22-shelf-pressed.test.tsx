// @vitest-environment happy-dom
// 計画 v0.8 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 6 [design]: スタンプの棚で、自分が押した絵文字に印 (aria-pressed や色) が付かない。
// 棚の 4 つのボタンにも、自分が押したものだけ aria-pressed="true" を付ける (色は CSS の [aria-pressed="true"])。
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { readFileSync } from "node:fs";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { button, click, render, setup, tab, teardown } from "./app-harness";

beforeEach(() => {
  setup();
});
afterEach(teardown);

const card = (el: Element, id: string) =>
  el.querySelector(`section[aria-label="みんなの夢"] [data-dream="${id}"]`) as HTMLElement;
const shelf = (c: Element) => c.querySelector('[role="group"][aria-label="スタンプを選ぶ"]') as HTMLElement;

test("AC-1: 棚を開くと、自分が押した「いいな」だけ aria-pressed=true、ほかは false", async () => {
  const el = await render();
  await tab(el, "みんなの夢");
  await click(button(card(el, "p1"), "スタンプ"));
  const s = shelf(card(el, "p1"));
  expect(button(s, "いいな")?.getAttribute("aria-pressed")).toBe("true");
  expect(button(s, "見たことある")?.getAttribute("aria-pressed")).toBe("false");
  expect(button(s, "こわい")?.getAttribute("aria-pressed")).toBe("false");
  expect(button(s, "ふしぎ")?.getAttribute("aria-pressed")).toBe("false");
});

test("AC-2: まだ何も押していない夢の棚は、4 つとも aria-pressed=false", async () => {
  const el = await render();
  await tab(el, "みんなの夢");
  await click(button(card(el, "p2"), "スタンプ"));
  const pressed = [...shelf(card(el, "p2")).querySelectorAll("button")].map((b) =>
    b.getAttribute("aria-pressed"),
  );
  expect(pressed).toEqual(["false", "false", "false", "false"]);
});

test('AC-3: style.css に棚の押したボタンの色 (.shelf の [aria-pressed="true"]) がある', () => {
  const css = readFileSync("src/style.css", "utf8");
  expect(css).toMatch(/\.shelf[^{}]*\[aria-pressed="true"\]\s*\{/);
});
