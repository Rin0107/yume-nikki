// @vitest-environment happy-dom
// 計画 v0.1 の受け入れテスト (wk が sha256 で固定する。変えない)
// 体験の核 3: 公開された夢が新着の流れに新しい順に並ぶ (ランダムなユーザー名と「何分前」)。夢の文が主役。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { relativeTime } from "../../../src/time";
import { render, setup, tab, teardown, type World } from "./app-harness";

let w: World;
beforeEach(() => {
  w = setup();
});
afterEach(teardown);

const feed = (el: Element) => el.querySelector('section[aria-label="みんなの夢"]') as HTMLElement;
const cards = (el: Element) => [...feed(el).querySelectorAll<HTMLElement>("article[data-dream]")];

test("AC-1: relativeTime は「たった今」「n分前」「n時間前」「n日前」", () => {
  const now = new Date(2026, 10, 26, 7, 0).getTime();
  expect(relativeTime(now - 20_000, now)).toBe("たった今");
  expect(relativeTime(now - 3 * 60_000, now)).toBe("3分前");
  expect(relativeTime(now - 59 * 60_000, now)).toBe("59分前");
  expect(relativeTime(now - 60 * 60_000, now)).toBe("1時間前");
  expect(relativeTime(now - 23 * 3_600_000, now)).toBe("23時間前");
  expect(relativeTime(now - 26 * 3_600_000, now)).toBe("1日前");
  expect(relativeTime(now + 5_000, now)).toBe("たった今");
});

test("AC-2: みんなの夢のタブで、流れを読み、1 件ずつユーザー名・何分前・本文が出る", async () => {
  const el = await render();
  await tab(el, "みんなの夢");
  expect(w.calls).toContain("GET feed");
  expect(cards(el).map((c) => c.dataset.dream)).toEqual(["p1", "p2"]);
  const first = cards(el)[0] as HTMLElement;
  expect(first.querySelector(".who")?.textContent).toBe("ねむいアザラシ · 3分前");
  expect(first.querySelector("p")?.textContent).toBe("空を泳いでいたら、雲がわたあめの味だった");
});

test("AC-3: 流れが空なら見本が出て、説明の文は出ない", async () => {
  w.routes.feed = () => [200, { dreams: [] }];
  const el = await render();
  await tab(el, "みんなの夢");
  expect(cards(el)).toEqual([]);
  expect(feed(el).querySelectorAll("article[data-sample]").length).toBeGreaterThan(0);
  expect(feed(el).textContent).not.toContain("まだ誰も公開していません");
});

test("AC-4: 読めなかったら知らせる", async () => {
  w.routes.feed = () => [500, { error: "失敗した" }];
  const el = await render();
  await tab(el, "みんなの夢");
  expect(el.querySelector('[role="alert"]')?.textContent).toBe("失敗した");
});
