// @vitest-environment happy-dom
// 計画 v0.4 の受け入れテスト (wk が sha256 で固定する。変えない)
// 体験の核 3: 新着の流れを眺め続けられる。サーバーは 1 回に 50 件まで (LIMITS.feed) なので、続きは「もっと見る」で読む。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { button, click, render, setup, tab, teardown, type World } from "./app-harness";

const base = new Date(2026, 10, 26, 6, 0).getTime();
const item = (i: number) => ({
  id: `f${i}`,
  body: `夢の${i}`,
  dreamtOn: "2026-11-26",
  handle: "ねむいアザラシ",
  createdAt: base - i * 60_000,
  stamps: { seen: 0, scary: 0, odd: 0, nice: 0 },
  mine: [],
});
const FIFTY = Array.from({ length: 50 }, (_, i) => item(i));
const LAST = FIFTY[49]?.createdAt as number;

let w: World;
beforeEach(() => {
  w = setup();
  w.routes.feed = (_m, _b, url) =>
    url.includes("before=") ? [200, { dreams: [item(50), item(51)] }] : [200, { dreams: FIFTY }];
});
afterEach(teardown);

const feed = (el: Element) => el.querySelector('section[aria-label="みんなの夢"]') as HTMLElement;
const cards = (el: Element) => [...feed(el).querySelectorAll<HTMLElement>("article[data-dream]")];

test("AC-1: 50 件そろって読めたら「もっと見る」が出て、押すと最後の夢の時刻より前を読んで下に足す", async () => {
  const el = await render();
  await tab(el, "みんなの夢");
  expect(cards(el)).toHaveLength(50);
  await click(button(feed(el), "もっと見る"));
  expect(w.calls).toContain(`GET feed?before=${LAST}`);
  expect(
    cards(el)
      .map((c) => c.dataset.dream)
      .slice(-3),
  ).toEqual(["f49", "f50", "f51"]);
  expect(cards(el)).toHaveLength(52);
});

test("AC-2: 続きが 50 件に届かなければ「もっと見る」は消える", async () => {
  const el = await render();
  await tab(el, "みんなの夢");
  await click(button(feed(el), "もっと見る"));
  expect(button(feed(el), "もっと見る")).toBeUndefined();
});

test("AC-3: 最初から 50 件に届かなければ「もっと見る」は出ない", async () => {
  w.routes.feed = () => [200, { dreams: [item(0), item(1)] }];
  const el = await render();
  await tab(el, "みんなの夢");
  expect(cards(el)).toHaveLength(2);
  expect(button(feed(el), "もっと見る")).toBeUndefined();
});
