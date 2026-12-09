// @vitest-environment happy-dom
// 計画 v0.10 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 8 [design]: 日記の探す欄の × がブラウザ既定の検索欄の消すボタンのまま。
// 既定の × は消し、探す欄に字があるときだけ、案 D の色の「×」ボタン (aria-label「探す言葉を消す」、class clear) を出す。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { button, click, render, setup, tab, teardown, type } from "./app-harness";
import { prop } from "./v0.7-css";

beforeEach(() => {
  setup();
});
afterEach(teardown);

const diary = (el: Element) => el.querySelector('section[aria-label="日記"]') as HTMLElement;
const search = (el: Element) => diary(el).querySelector('input[aria-label="探す"]') as HTMLInputElement;
const cards = (el: Element) => diary(el).querySelectorAll("[data-dream]").length;

test("AC-1: 既定の検索欄の × を消す (-webkit-search-cancel-button の appearance: none)", () => {
  expect(prop('input[type="search"]::-webkit-search-cancel-button', "-webkit-appearance")).toBe("none");
  expect(prop('input[type="search"]::-webkit-search-cancel-button', "appearance")).toBe("none");
});

test("AC-2: 字がないときは「探す言葉を消す」は出ない", async () => {
  const el = await render();
  await tab(el, "日記");
  expect(button(diary(el), "探す言葉を消す")).toBeUndefined();
});

test("AC-3: 字を入れると「探す言葉を消す」(.clear) が出て、押すと欄が空になり全部の夢に戻る", async () => {
  const el = await render();
  await tab(el, "日記");
  const all = cards(el);
  await type(search(el), "歯");
  expect(cards(el)).toBe(1);
  const clear = button(diary(el), "探す言葉を消す");
  expect(clear).toBeDefined();
  expect(clear?.classList.contains("clear")).toBe(true);
  await click(clear);
  expect(search(el).value).toBe("");
  expect(cards(el)).toBe(all);
  expect(button(diary(el), "探す言葉を消す")).toBeUndefined();
});

test("AC-4: .clear は字の色 --sub、地なし、枠なし", () => {
  expect(prop(".clear", "color")).toBe("var(--sub)");
  expect(prop(".clear", "background")).toBe("none");
  expect(prop(".clear", "border")).toBe("0");
});
