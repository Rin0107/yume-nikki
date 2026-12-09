// @vitest-environment happy-dom
// 計画 v0.5 の受け入れテスト (wk が sha256 で固定する。変えない)
// 体験の核 1→2: 書いた夢が、すぐ日記に並ぶ (書いたあと日記を開くと読み直す)。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { button, click, render, setup, tab, teardown, type, type World } from "./app-harness";

let w: World;
const saved: {
  id: string;
  body: string;
  dreamtOn: string;
  isPublic: boolean;
  createdAt: number;
  updatedAt: number;
}[] = [];
beforeEach(() => {
  w = setup();
  saved.length = 0;
  w.routes.dreams = (m, body) => {
    if (m === "POST") {
      const b = body as { body: string; dreamtOn: string; isPublic: boolean };
      saved.unshift({ id: `n${saved.length}`, ...b, createdAt: 100, updatedAt: 100 });
      return [201, { id: `n${saved.length - 1}` }];
    }
    return [200, { dreams: saved }];
  };
});
afterEach(teardown);

test("AC-1: 書いて「日記に残す」→ 日記のタブに、その夢が今日の日付で出る", async () => {
  const el = await render();
  const area = el.querySelector('section[aria-label="書く"] textarea[aria-label="夢"]');
  await type(area, "なんか駅で走ってた");
  await click(button(el.querySelector('section[aria-label="書く"]') as Element, "日記に残す"));
  await tab(el, "日記");
  const diary = el.querySelector('section[aria-label="日記"]') as HTMLElement;
  expect([
    ...new Set(
      [...diary.querySelectorAll(".item .day > span:first-child")].map((s) => s.textContent?.trim()),
    ),
  ]).toEqual(["11月26日"]);
  expect(diary.querySelector("button[data-dream]")?.textContent).toContain("なんか駅で走ってた");
});

test("AC-2: 2 つ書くと、新しい方が上", async () => {
  const el = await render();
  const s = () => el.querySelector('section[aria-label="書く"]') as Element;
  for (const t of ["一つ目の夢", "二つ目の夢"]) {
    await type(s().querySelector('textarea[aria-label="夢"]'), t);
    await click(button(s(), "日記に残す"));
  }
  await tab(el, "日記");
  const items = [...el.querySelectorAll('section[aria-label="日記"] button[data-dream]')];
  expect(items.map((b) => b.textContent?.includes("二つ目の夢"))).toEqual([true, false]);
});
