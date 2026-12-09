// @vitest-environment happy-dom
// 計画 v0.7 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 5 (2026-12-01) の一番の弱点: 初めて使う人がみんなの夢を開いても誰の夢も流れておらず、説明の文が出るだけ。
// 公開の夢が少ないとき (続きがなく 10 件より少ない)、本物の夢の下にアプリが用意した「見本」の夢を並べる。
// 見本は本物と見分けられる (「見本」の印・data-sample)。サーバーには何も送らない。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { SAMPLE_DREAMS } from "../../../src/samples";
import { findPersonalInfo } from "../../../src/pii";
import { button, FEED, render, setup, tab, teardown, type World } from "./app-harness";

let w: World;
beforeEach(() => {
  w = setup();
});
afterEach(teardown);

const feed = (el: Element) => el.querySelector('section[aria-label="みんなの夢"]') as HTMLElement;
const samples = (el: Element) => [...feed(el).querySelectorAll<HTMLElement>("article[data-sample]")];

test("AC-1: 流れが空なら、見本の夢が 5 件以上並び、説明の文は出ない", async () => {
  w.routes.feed = () => [200, { dreams: [] }];
  const el = await render();
  await tab(el, "みんなの夢");
  const s = samples(el);
  expect(s.length).toBeGreaterThanOrEqual(5);
  for (const c of s) {
    expect(c.classList.contains("item")).toBe(true);
    expect(c.hasAttribute("data-dream")).toBe(false);
    expect(c.querySelector(".meta .who")?.textContent?.trim().length).toBeGreaterThan(0);
    expect(c.querySelector(".badge")?.textContent?.trim()).toBe("見本");
    expect(c.querySelector("p")?.textContent?.trim().length).toBeGreaterThan(0);
    // 見本は通報・ミュートできない (相手がいない)
    expect(button(c, "その他")).toBeUndefined();
  }
  expect(feed(el).textContent).not.toContain("まだ誰も公開していません");
  expect(feed(el).textContent).not.toContain("書く で");
  expect(feed(el).querySelector(".empty")).toBeNull();
});

test("AC-2: 本物の夢が少ないときは、本物が先、見本はその下", async () => {
  const el = await render();
  await tab(el, "みんなの夢");
  const all = [...feed(el).querySelectorAll<HTMLElement>("article")];
  expect(all.slice(0, 2).map((a) => a.dataset.dream)).toEqual(["p1", "p2"]);
  expect(all.slice(2).length).toBeGreaterThanOrEqual(5);
  expect(all.slice(2).every((a) => a.hasAttribute("data-sample"))).toBe(true);
});

test("AC-3: 続きがある (50 件返ってきた) ときは見本を出さない", async () => {
  const many = Array.from({ length: 50 }, (_, i) => ({ ...FEED[1], id: `m${i}`, createdAt: 1000 - i }));
  w.routes.feed = () => [200, { dreams: many }];
  const el = await render();
  await tab(el, "みんなの夢");
  expect(samples(el)).toEqual([]);
});

test("AC-4: 見本は src/samples.ts の SAMPLE_DREAMS。id は sample- で始まり、個人が分かることを含まない", () => {
  expect(SAMPLE_DREAMS.length).toBeGreaterThanOrEqual(5);
  for (const d of SAMPLE_DREAMS) {
    expect(d.id.startsWith("sample-")).toBe(true);
    expect(d.body.length).toBeGreaterThan(0);
    expect(d.body.length).toBeLessThanOrEqual(80);
    expect(findPersonalInfo(d.body)).toBeNull();
  }
});

test("AC-5: 見本を出しても、サーバーに見本のことを送らない", async () => {
  w.routes.feed = () => [200, { dreams: [] }];
  const el = await render();
  await tab(el, "みんなの夢");
  expect(w.calls.filter((c) => c.includes("sample"))).toEqual([]);
});
