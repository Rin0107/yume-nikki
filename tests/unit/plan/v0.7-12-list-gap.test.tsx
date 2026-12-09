// @vitest-environment happy-dom
// 計画 v0.7 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 5 [design]: みんなの夢のカード同士が隙間なくくっついている (見本は間があいている)。
// みんなの夢の section を .feed、日記の section を .diary にし、縦に並べて間を --sp-2 にする。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { render, setup, tab, teardown } from "./app-harness";
import { prop } from "./v0.7-css";

beforeEach(() => {
  setup();
});
afterEach(teardown);

test("AC-1: みんなの夢は section.feed、日記は section.diary", async () => {
  const el = await render();
  await tab(el, "みんなの夢");
  expect(el.querySelector('section[aria-label="みんなの夢"]')?.classList.contains("feed")).toBe(true);
  await tab(el, "日記");
  expect(el.querySelector('section[aria-label="日記"]')?.classList.contains("diary")).toBe(true);
});

test("AC-2: .feed と .diary は縦の flex で、間は --sp-2", () => {
  for (const s of [".feed", ".diary"]) {
    expect(prop(s, "display"), s).toBe("flex");
    expect(prop(s, "flex-direction"), s).toBe("column");
    expect(prop(s, "gap"), s).toBe("var(--sp-2)");
  }
});

test("AC-3: 流れのカードは .feed の直の子 (間が効く)", async () => {
  const el = await render();
  await tab(el, "みんなの夢");
  const cards = [...el.querySelectorAll('section[aria-label="みんなの夢"] article[data-dream]')];
  expect(cards.length).toBe(2);
  for (const c of cards) expect(c.parentElement?.classList.contains("feed")).toBe(true);
});
