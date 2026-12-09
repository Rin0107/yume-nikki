// @vitest-environment happy-dom
// 計画 v0.5 の受け入れテスト (wk が sha256 で固定する。変えない)
// 体験の核 3: 「残して公開する」で書いた夢が、すぐ「みんなの夢」の流れに出る (開くたびに読み直す)。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { button, click, render, setup, tab, teardown, type, type World } from "./app-harness";

let w: World;
const feed: {
  id: string;
  body: string;
  dreamtOn: string;
  handle: string;
  createdAt: number;
  stamps: object;
  mine: string[];
}[] = [];
beforeEach(() => {
  w = setup();
  feed.length = 0;
  w.routes.dreams = (m, body) => {
    if (m !== "POST") return [200, { dreams: [] }];
    const b = body as { body: string; dreamtOn: string; isPublic: boolean };
    if (b.isPublic)
      feed.unshift({
        id: "mine1",
        body: b.body,
        dreamtOn: b.dreamtOn,
        handle: "ねむいアザラシ",
        createdAt: Date.now(),
        stamps: { seen: 0, scary: 0, odd: 0, nice: 0 },
        mine: [],
      });
    return [201, { id: "mine1" }];
  };
  w.routes.feed = () => [200, { dreams: feed }];
});
afterEach(teardown);

test("AC-1: みんなの夢を一度開いてから「残して公開する」で書くと、次に開いたとき先頭に出る", async () => {
  const el = await render();
  await tab(el, "みんなの夢");
  expect(el.querySelectorAll('section[aria-label="みんなの夢"] article[data-dream]').length).toBe(0);
  await tab(el, "書く");
  const s = el.querySelector('section[aria-label="書く"]') as Element;
  await click(button(s.querySelector('[role="group"][aria-label="公開範囲"]') as Element, "みんなに公開"));
  await type(s.querySelector('textarea[aria-label="夢"]'), "雲がわたあめの味だった");
  await click(button(s, "残して公開する"));
  await tab(el, "みんなの夢");
  const first = el.querySelector('section[aria-label="みんなの夢"] article[data-dream]');
  expect(first?.textContent).toContain("雲がわたあめの味だった");
  expect(first?.textContent).toContain("ねむいアザラシ");
});

test("AC-2: 「日記に残す」(自分だけ) で書いた夢は流れに出ない", async () => {
  const el = await render();
  const s = el.querySelector('section[aria-label="書く"]') as Element;
  await type(s.querySelector('textarea[aria-label="夢"]'), "歯が全部抜ける夢");
  await click(button(s, "日記に残す"));
  await tab(el, "みんなの夢");
  expect(el.querySelectorAll('section[aria-label="みんなの夢"] article[data-dream]').length).toBe(0);
  expect(w.calls.filter((c) => c.startsWith("GET feed")).length).toBeGreaterThanOrEqual(1);
});
