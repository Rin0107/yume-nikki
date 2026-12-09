// @vitest-environment happy-dom
// 計画 v0.7 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 5 [design]: 日記のカードに日付がなく、「12月1日」の見出しの下に並ぶ。
// 「公開中」の印が本文の後ろに続けて出て、見本のように右上に置かれていない。
// 見本 (案 D の日記): カードの上の行 (.day) の左に日付、右に「公開中」。その下に本文 (.body)。日ごとの見出しは置かない。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { render, setup, tab, teardown } from "./app-harness";
import { prop } from "./v0.7-css";

beforeEach(() => {
  setup();
});
afterEach(teardown);

const items = (el: Element) => [
  ...el.querySelectorAll<HTMLElement>('section[aria-label="日記"] .item[data-dream]'),
];

test("AC-1: 日記に日ごとの見出し (h3) はない", async () => {
  const el = await render();
  await tab(el, "日記");
  expect(el.querySelectorAll('section[aria-label="日記"] h3').length).toBe(0);
});

test("AC-2: どのカードも、先頭が .day (左に「11月26日」の形の日付)、次が .body (本文)", async () => {
  const el = await render();
  await tab(el, "日記");
  const list = items(el);
  expect(list.map((b) => b.dataset.dream)).toEqual(["d2", "d1", "d3"]);
  expect(list.map((b) => b.firstElementChild?.classList.contains("day"))).toEqual([true, true, true]);
  expect(list.map((b) => b.querySelector(".day > span")?.textContent)).toEqual([
    "11月26日",
    "11月26日",
    "11月25日",
  ]);
  expect(list.map((b) => b.querySelector(".body")?.textContent)).toEqual([
    "エレベーターが横に動いて、知らない駅に着いた",
    "海の上の学校。先生が猫だった",
    "歯が全部抜ける夢。また",
  ]);
});

test("AC-3: 「公開中」の印は .day の中 (右上) にあり、本文の中にはない", async () => {
  const el = await render();
  await tab(el, "日記");
  const [pub, priv] = items(el);
  expect(pub?.querySelector(".day .badge")?.textContent).toBe("公開中");
  expect(pub?.querySelector(".body .badge")).toBeNull();
  expect(priv?.querySelector(".badge")).toBeNull();
});

test("AC-4: カードの .day は左右に分けて並べる (flex・space-between)、字は --fs-xs・--sub", () => {
  expect(prop(".item .day", "display")).toBe("flex");
  expect(prop(".item .day", "justify-content")).toBe("space-between");
  expect(prop(".item .day", "font-size")).toBe("var(--fs-xs)");
  expect(prop(".item .day", "color")).toBe("var(--sub)");
});
