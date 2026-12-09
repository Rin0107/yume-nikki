// @vitest-environment happy-dom
// 計画 v0.1 の受け入れテスト (wk が sha256 で固定する。変えない)
// 体験の核 2: 自分の夢日記として見返せる (日付ごと。キーワードで探せる)。公開中の夢には「公開中」の印。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { render, setup, tab, teardown, type, type World } from "./app-harness";

let w: World;
beforeEach(() => {
  w = setup();
});
afterEach(teardown);

const diary = (el: Element) => el.querySelector('section[aria-label="日記"]') as HTMLElement;
const days = (el: Element) => [
  ...new Set(
    [...diary(el).querySelectorAll(".item .day > span:first-child")].map((s) => s.textContent?.trim()),
  ),
];
const items = (el: Element) => [...diary(el).querySelectorAll<HTMLButtonElement>("button[data-dream]")];

test("AC-1: 日記のタブで、夢が見た日ごとに新しい日から並ぶ (日付は「11月26日」の形)", async () => {
  const el = await render();
  await tab(el, "日記");
  expect(diary(el)).not.toBeNull();
  expect(days(el)).toEqual(["11月26日", "11月25日"]);
  expect(items(el).map((b) => b.dataset.dream)).toEqual(["d2", "d1", "d3"]);
  expect(items(el)[1]?.textContent).toContain("海の上の学校。先生が猫だった");
});

test("AC-2: 公開中の夢にだけ「公開中」の印が付く", async () => {
  const el = await render();
  await tab(el, "日記");
  expect(items(el).map((b) => b.textContent?.includes("公開中"))).toEqual([true, false, false]);
});

test("AC-3: 探す欄に言葉を入れると、それを含む夢だけになる。合わなければ日付も消える", async () => {
  const el = await render();
  await tab(el, "日記");
  const search = diary(el).querySelector<HTMLInputElement>('input[type="search"][aria-label="探す"]');
  await type(search, "駅");
  expect(items(el).map((b) => b.dataset.dream)).toEqual(["d2"]);
  expect(days(el)).toEqual(["11月26日"]);
  await type(search, "ないことば");
  expect(items(el)).toEqual([]);
  await type(search, "");
  expect(items(el).length).toBe(3);
});

test("AC-4: 夢がひとつもなければ、書く画面への入口のボタンだけを出す", async () => {
  w.routes.dreams = () => [200, { dreams: [] }];
  const el = await render();
  await tab(el, "日記");
  expect(items(el)).toEqual([]);
  const go = [...diary(el).querySelectorAll("button")].find((b) => b.textContent?.trim() === "夢を書く");
  expect(go).toBeDefined();
});
