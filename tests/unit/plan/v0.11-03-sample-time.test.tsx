// @vitest-environment happy-dom
// 計画 v0.11 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 9 の一番の弱点: 見本の夢に時刻がなく、見本 (ui-mock.html 案 D の新着の流れ「ねむいアザラシ · 3分前」) と違って作り物に見える。
// 見本にも、並んだ順に古くなる「何分前」を付ける (開いた時刻から数える。src/samples.ts の samplesFor)。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ register: vi.fn(), login: vi.fn() }));
vi.mock("../../../src/passkey", () => pk);

import { samplesFor } from "../../../src/samples";
import { render, setup, tab, teardown, type World } from "./app-harness";

let w: World;
beforeEach(() => {
  w = setup();
  w.routes.feed = () => [200, { dreams: [] }];
});
afterEach(teardown);

test("AC-1: samplesFor(now) の createdAt は now より前で、並んだ順に古くなり、どれも 1 日以内", () => {
  const now = new Date(2026, 11, 9, 7, 0, 0);
  const list = samplesFor(now);
  let prev = now.getTime();
  for (const d of list) {
    expect(d.createdAt).toBeLessThan(prev);
    expect(now.getTime() - d.createdAt).toBeLessThan(24 * 3_600_000);
    prev = d.createdAt;
  }
  expect(now.getTime() - (list[0]?.createdAt ?? 0)).toBeLessThanOrEqual(10 * 60_000);
});

test("AC-2: 見本のカードの名前の行は「名前 · N分前」か「名前 · N時間前」", async () => {
  const el = await render();
  await tab(el, "みんなの夢");
  const cards = [...el.querySelectorAll<HTMLElement>("article[data-sample]")];
  expect(cards.length).toBeGreaterThan(0);
  for (const c of cards)
    expect(c.querySelector(".who")?.textContent?.trim()).toMatch(/^\S+ · \d+(分|時間)前$/);
});
