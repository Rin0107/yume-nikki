// @vitest-environment happy-dom
// 計画 v0.10 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 8 の一番の弱点: 見本の夢がどれも同じ「夢日記」の名前で並び、作り物に見える。
// 見本を 10 件以上にし、1 件ずつ違う、夢を見ていそうなユーザー名 (例「3時のクジラ」) を付ける。「見本」の印 (.badge) は残す。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { SAMPLE_DREAMS } from "../../../src/samples";
import { findPersonalInfo } from "../../../src/pii";
import { render, setup, tab, teardown, type World } from "./app-harness";

let w: World;
beforeEach(() => {
  w = setup();
});
afterEach(teardown);

test("AC-1: 見本は 10 件以上で、ユーザー名は 1 件ずつ違い、「夢日記」ではない", () => {
  expect(SAMPLE_DREAMS.length).toBeGreaterThanOrEqual(10);
  const names = SAMPLE_DREAMS.map((d) => d.handle);
  expect(new Set(names).size).toBe(names.length);
  for (const n of names) {
    expect(n).not.toBe("夢日記");
    expect(n.length).toBeGreaterThan(0);
    expect(n.length).toBeLessThanOrEqual(10);
    expect(findPersonalInfo(n), n).toBeNull();
  }
  const bodies = SAMPLE_DREAMS.map((d) => d.body);
  expect(new Set(bodies).size).toBe(bodies.length);
});

test("AC-2: 流れが空のとき、見本のカードの名前の行にそれぞれのユーザー名が出て、「見本」の印も残る", async () => {
  w.routes.feed = () => [200, { dreams: [] }];
  const el = await render();
  await tab(el, "みんなの夢");
  const cards = [
    ...el.querySelectorAll<HTMLElement>('section[aria-label="みんなの夢"] article[data-sample]'),
  ];
  expect(cards.length).toBe(SAMPLE_DREAMS.length);
  for (const c of cards) {
    const d = SAMPLE_DREAMS.find((x) => x.id === c.dataset.sample);
    expect(d).toBeDefined();
    expect(c.querySelector(".meta .who")?.textContent).toContain(d?.handle);
    expect(c.querySelector(".badge")?.textContent?.trim()).toBe("見本");
  }
});
