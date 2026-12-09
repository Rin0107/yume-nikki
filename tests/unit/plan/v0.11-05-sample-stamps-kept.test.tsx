// @vitest-environment happy-dom
// 計画 v0.11 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 9: 見本の夢に押したスタンプは画面の中だけなので、開き直すと押した印と数が消える。
// 見本に押したスタンプ (見本の id とスタンプの種類だけ) を端末の localStorage (yume-nikki:sample-stamps) に置き、開き直しても残す。
// サーバーには送らない。DATA.md の「ブラウザの中だけ」の表に書く。
import { readFileSync } from "node:fs";
import { act } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ register: vi.fn(), login: vi.fn() }));
vi.mock("../../../src/passkey", () => pk);

import { button, click, render, setup, tab, teardown, type World } from "./app-harness";

let w: World;
beforeEach(() => {
  w = setup();
  w.routes.feed = () => [200, { dreams: [] }];
});
afterEach(teardown);

const card = (el: Element, id: string) => el.querySelector(`article[data-sample="${id}"]`) as HTMLElement;
const count = (c: Element, kind: string) => {
  const b = c.querySelector(`.stamps [data-stamp="${kind}"]`);
  return b ? Number((b.textContent ?? "").replace(/\D/g, "")) : 0;
};

test("AC-1: 見本に押したスタンプは、開き直しても押したまま・数も +1 のまま", async () => {
  let el = await render();
  await tab(el, "みんなの夢");
  const id = (el.querySelector("article[data-sample]") as HTMLElement).dataset.sample as string;
  const before = count(card(el, id), "nice");
  await click(button(card(el, id), "スタンプ"));
  await click(button(card(el, id).querySelector(".shelf") as Element, "いいな"));
  await act(async () => document.body.replaceChildren());
  el = await render();
  await tab(el, "みんなの夢");
  expect(count(card(el, id), "nice")).toBe(before + 1);
  expect(card(el, id).querySelector('.stamps [data-stamp="nice"]')?.getAttribute("aria-pressed")).toBe(
    "true",
  );
  expect(w.calls.filter((c) => c.startsWith("POST"))).toEqual([]);
});

test("AC-2: 置くのは yume-nikki:sample-stamps に、見本の id と種類だけ", async () => {
  const el = await render();
  await tab(el, "みんなの夢");
  const id = (el.querySelector("article[data-sample]") as HTMLElement).dataset.sample as string;
  await click(button(card(el, id), "スタンプ"));
  await click(button(card(el, id).querySelector(".shelf") as Element, "ふしぎ"));
  const raw = localStorage.getItem("yume-nikki:sample-stamps");
  expect(raw).not.toBeNull();
  expect(JSON.parse(raw as string)).toEqual({ [id]: ["odd"] });
});

test("AC-3: 壊れた値が置かれていても、見本はふつうに出る", async () => {
  localStorage.setItem("yume-nikki:sample-stamps", '{"sample-1":"x"');
  const el = await render();
  await tab(el, "みんなの夢");
  expect(el.querySelectorAll("article[data-sample]").length).toBeGreaterThan(0);
});

test("AC-4: DATA.md に yume-nikki:sample-stamps の行がある", () => {
  expect(readFileSync("DATA.md", "utf8")).toContain("`yume-nikki:sample-stamps`");
});
