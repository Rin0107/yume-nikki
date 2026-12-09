// @vitest-environment happy-dom
// 計画 v0.5 の受け入れテスト (wk が sha256 で固定する。変えない)
// 「みんなの夢」の画面を見本 (ui-mock.html の案 D、「新着の流れ」) の部品で組む。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { render, setup, tab, teardown, type World } from "./app-harness";

let w: World;
beforeEach(() => {
  w = setup();
});
afterEach(teardown);

const feed = (el: Element) => el.querySelector('section[aria-label="みんなの夢"]') as HTMLElement;

test("AC-1: 上の段 (.sky) は「みんなの夢」と、日の出のあとは「朝」", async () => {
  const el = await render();
  await tab(el, "みんなの夢");
  const sky = feed(el).querySelector(".sky");
  expect(sky?.textContent).toContain("みんなの夢");
  expect(sky?.textContent).toContain("朝");
});

test("AC-2: 夢は article.item で、名前と時刻は .meta の中", async () => {
  const el = await render();
  await tab(el, "みんなの夢");
  const cards = [...feed(el).querySelectorAll("article[data-dream]")];
  expect(cards.length).toBe(2);
  for (const c of cards) {
    expect(c.classList.contains("item")).toBe(true);
    expect(c.querySelector(".meta .who")).not.toBeNull();
  }
});

test("AC-3: 流れが空のときは .empty を出さず見本の article[data-sample] が .item で並ぶ", async () => {
  w.routes.feed = () => [200, { dreams: [] }];
  const el = await render();
  await tab(el, "みんなの夢");
  expect(feed(el).querySelector(".empty")).toBeNull();
  const s = [...feed(el).querySelectorAll("article[data-sample]")];
  expect(s.length).toBeGreaterThan(0);
  expect(s.every((a) => a.classList.contains("item"))).toBe(true);
  expect(el.querySelectorAll("[style]").length).toBe(0);
});
