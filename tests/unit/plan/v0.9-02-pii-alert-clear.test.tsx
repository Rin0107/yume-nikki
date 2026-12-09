// @vitest-environment happy-dom
// 計画 v0.9 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 7: 個人情報で止められたときの赤い文が、文を書き直したり公開範囲を切り替えたりしても消えずに残る。
// 直し始めたら (文を変える・公開範囲を変える) 赤い文は消える。送るのは止めたまま (サーバーに送らない)。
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
const area = (el: Element) => write(el).querySelector('textarea[aria-label="夢"]') as Element;
const alertText = (el: Element) => write(el).querySelector('[role="alert"]')?.textContent ?? "";
const stopped = async (el: Element) => {
  await type(area(el), "090-1234-5678 に電話する夢");
  await click(button(write(el), "日記に残す") as Element);
  expect(alertText(el)).toContain("電話番号");
  expect(w.calls.some((c) => c.startsWith("POST dreams"))).toBe(false);
};

test("AC-1: 文を書き直すと赤い文が消える", async () => {
  const el = await render();
  await stopped(el);
  await type(area(el), "電話する夢");
  expect(alertText(el)).toBe("");
});

test("AC-2: 公開範囲を切り替えると赤い文が消える", async () => {
  const el = await render();
  await stopped(el);
  await click(
    button(write(el).querySelector('[aria-label="公開範囲"]') as Element, "みんなに公開") as Element,
  );
  expect(alertText(el)).toBe("");
});

test("AC-3: 直したあと押すと、今度は送れる", async () => {
  const el = await render();
  await stopped(el);
  await type(area(el), "電話する夢");
  await click(button(write(el), "日記に残す") as Element);
  expect(w.calls.some((c) => c.startsWith("POST dreams"))).toBe(true);
});
