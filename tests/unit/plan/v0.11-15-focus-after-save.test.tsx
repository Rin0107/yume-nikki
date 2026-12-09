// @vitest-environment happy-dom
// 計画 v0.11 の受け入れテスト (wk が sha256 で固定する。変えない)
// 起き抜けに夢をいくつも続けて残したい。残したあと、焦点が押したボタンに残り、次の夢を書くのにもう一度欄を押す必要がある。
// 残せたら焦点を書く欄 (textarea) に戻す。送れなかったときは戻さない (知らせを読めるように)。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ register: vi.fn(), login: vi.fn() }));
vi.mock("../../../src/passkey", () => pk);

import { button, click, render, setup, teardown, type, type World } from "./app-harness";

let w: World;
beforeEach(() => {
  w = setup();
});
afterEach(teardown);

const write = (el: Element) => el.querySelector('section[aria-label="書く"]') as HTMLElement;

test("AC-1: 残せたら焦点は書く欄", async () => {
  const el = await render();
  await type(write(el).querySelector("textarea"), "海の上の学校");
  const b = button(write(el), "日記に残す") as HTMLButtonElement;
  b.focus();
  await click(b);
  expect(document.activeElement).toBe(write(el).querySelector("textarea"));
});

test("AC-2: 送れなかったときは書く欄に戻さない", async () => {
  w.routes.dreams = (m) => (m === "POST" ? [500, { error: "だめ" }] : [200, { dreams: [] }]);
  const el = await render();
  await type(write(el).querySelector("textarea"), "海の上の学校");
  const b = button(write(el), "日記に残す") as HTMLButtonElement;
  b.focus();
  await click(b);
  expect(document.activeElement).not.toBe(write(el).querySelector("textarea"));
});
