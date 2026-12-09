// @vitest-environment happy-dom
// 計画 v0.5 の受け入れテスト (wk が sha256 で固定する。変えない)
// 「日記」の画面を見本 (ui-mock.html の案 D 夜と夜明け、「日記」) の部品で組む。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { render, setup, tab, teardown, type World } from "./app-harness";

let w: World;
beforeEach(() => {
  w = setup();
});
afterEach(teardown);

const diary = (el: Element) => el.querySelector('section[aria-label="日記"]') as HTMLElement;

test("AC-1: 上の段 (.sky) は「わたしの夢 · 11月」。夢は .item、公開中の印は .badge", async () => {
  const el = await render();
  await tab(el, "日記");
  expect(diary(el).querySelector(".sky")?.textContent).toContain("わたしの夢 · 11月");
  const items = [...diary(el).querySelectorAll("button[data-dream]")];
  expect(items.length).toBe(3);
  for (const b of items) expect(b.classList.contains("item")).toBe(true);
  const badges = [...diary(el).querySelectorAll(".badge")];
  expect(badges.map((b) => b.textContent?.trim())).toEqual(["公開中"]);
});

test("AC-2: 探す欄は .field", async () => {
  const el = await render();
  await tab(el, "日記");
  expect(diary(el).querySelector('input[type="search"]')?.classList.contains("field")).toBe(true);
});

test("AC-3: 夢がないときは .empty の中に .btn の「夢を書く」", async () => {
  w.routes.dreams = () => [200, { dreams: [] }];
  const el = await render();
  await tab(el, "日記");
  const empty = diary(el).querySelector(".empty");
  const go = [...(empty?.querySelectorAll("button") ?? [])].find((b) => b.textContent?.trim() === "夢を書く");
  expect(go?.classList.contains("btn")).toBe(true);
  expect(el.querySelectorAll("[style]").length).toBe(0);
});
