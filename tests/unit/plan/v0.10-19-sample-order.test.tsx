// @vitest-environment happy-dom
// 計画 v0.10 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 8 の一番の弱点の続き: 見本の夢がいつも同じ順で並び、開くたびに同じ画面になる (流れている感じがない)。
// 見本の並びを、みんなの夢を開いた日 (端末の日付) で決まった順にずらす。同じ日のうちは同じ順 (並びが跳ねない)。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { SAMPLE_DREAMS } from "../../../src/samples";
import { render, setup, tab, teardown, type World } from "./app-harness";

let w: World;
beforeEach(() => {
  w = setup();
  w.routes.feed = () => [200, { dreams: [] }];
});
afterEach(teardown);

const order = async () => {
  const el = await render();
  await tab(el, "みんなの夢");
  const ids = [...el.querySelectorAll<HTMLElement>("article[data-sample]")].map(
    (a) => a.dataset.sample ?? "",
  );
  document.body.replaceChildren();
  return ids;
};

test("AC-1: 見本は全部 1 回ずつ並ぶ", async () => {
  const ids = await order();
  expect([...ids].sort()).toEqual(SAMPLE_DREAMS.map((d) => d.id).sort());
});

test("AC-2: 日が変わると最初の見本が変わり、同じ日なら同じ順", async () => {
  vi.setSystemTime(new Date(2026, 10, 26, 7, 0, 0));
  const a = await order();
  vi.setSystemTime(new Date(2026, 10, 26, 22, 0, 0));
  const a2 = await order();
  vi.setSystemTime(new Date(2026, 10, 27, 7, 0, 0));
  const b = await order();
  expect(a2).toEqual(a);
  expect(b[0]).not.toBe(a[0]);
});
