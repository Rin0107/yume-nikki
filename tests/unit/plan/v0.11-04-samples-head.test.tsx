// @vitest-environment happy-dom
// 計画 v0.11 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 9 の一番の弱点: 見本の夢の 1 枚ずつに「見本」の札が付き、作り物に見える。
// 札をカードから外し、見本の並びの上に 1 回だけ、小さな見出し「見本の夢」(.samples-head) を置く。本物と見分けられることは変えない。
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ register: vi.fn(), login: vi.fn() }));
vi.mock("../../../src/passkey", () => pk);

import { FEED, render, setup, tab, teardown, type World } from "./app-harness";
import { prop } from "./v0.7-css";

let w: World;
beforeEach(() => {
  w = setup();
});
afterEach(teardown);

const feed = (el: Element) => el.querySelector('section[aria-label="みんなの夢"]') as HTMLElement;

test("AC-1: 見本のカードには札 (.badge) がない", async () => {
  w.routes.feed = () => [200, { dreams: [] }];
  const el = await render();
  await tab(el, "みんなの夢");
  const cards = [...feed(el).querySelectorAll("article[data-sample]")];
  expect(cards.length).toBeGreaterThan(0);
  for (const c of cards) expect(c.querySelector(".badge")).toBeNull();
});

test("AC-2: 見本の並びの上に 1 回だけ「見本の夢」の見出しがあり、本物の夢の下・最初の見本の直前", async () => {
  w.routes.feed = () => [200, { dreams: FEED }];
  const el = await render();
  await tab(el, "みんなの夢");
  const heads = [...feed(el).querySelectorAll(".samples-head")];
  expect(heads.length).toBe(1);
  expect(heads[0]?.textContent?.trim()).toBe("見本の夢");
  expect(heads[0]?.nextElementSibling?.hasAttribute("data-sample")).toBe(true);
  expect(heads[0]?.previousElementSibling?.getAttribute("data-dream")).toBe("p2");
});

test("AC-3: 見本を出さないとき (50 件返ってきた) は見出しも出ない", async () => {
  const many = Array.from({ length: 50 }, (_, i) => ({ ...FEED[1], id: `x${i}`, createdAt: 1000 - i }));
  w.routes.feed = () => [200, { dreams: many }];
  const el = await render();
  await tab(el, "みんなの夢");
  expect(feed(el).querySelector(".samples-head")).toBeNull();
});

test("AC-4: .samples-head は --sub の小さな字 (--fs-xs)、design-system.md の部品に書く", () => {
  expect(prop(".samples-head", "color")).toBe("var(--sub)");
  expect(prop(".samples-head", "font-size")).toBe("var(--fs-xs)");
  expect(readFileSync("docs/design-system.md", "utf8")).toContain("`.samples-head`");
});
