// @vitest-environment happy-dom
// 計画 v0.11 の受け入れテスト (wk が sha256 で固定する。変えない)
// 体験の核「残す → 日記で見返す / 公開して流れに出る」を 1 回で通す。残したあとの知らせの横に、行き先へのボタンを 1 つ出す。
// 自分だけで残したら「日記で見る」、公開して残したら「みんなの夢で見る」。押すとそのタブに移る (説明の文は置かない)。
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
const current = (el: Element) =>
  el.querySelector('nav[aria-label="画面"] [aria-current="page"]')?.textContent?.trim();

test("AC-1: 自分だけで残すと「日記で見る」が出て、押すと日記に移る", async () => {
  const el = await render();
  await type(write(el).querySelector("textarea"), "海の上の学校");
  await click(button(write(el), "日記に残す"));
  expect(button(write(el), "みんなの夢で見る")).toBeUndefined();
  await click(button(write(el), "日記で見る"));
  expect(current(el)).toBe("日記");
  expect(el.querySelector('section[aria-label="日記"]')).not.toBeNull();
});

test("AC-2: 公開して残すと「みんなの夢で見る」が出て、押すとみんなの夢に移る", async () => {
  const el = await render();
  await type(write(el).querySelector("textarea"), "海の上の学校");
  await click(button(write(el), "みんなに公開"));
  await click(button(write(el), "残して公開する"));
  expect(button(write(el), "日記で見る")).toBeUndefined();
  await click(button(write(el), "みんなの夢で見る"));
  expect(current(el)).toBe("みんなの夢");
});

test("AC-3: 残す前と、送れなかったときは出ない", async () => {
  w.routes.dreams = (m) => (m === "POST" ? [500, { error: "だめ" }] : [200, { dreams: [] }]);
  const el = await render();
  expect(button(write(el), "日記で見る")).toBeUndefined();
  await type(write(el).querySelector("textarea"), "海の上の学校");
  await click(button(write(el), "日記に残す"));
  expect(button(write(el), "日記で見る")).toBeUndefined();
});
