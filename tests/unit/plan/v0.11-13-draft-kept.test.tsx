// @vitest-environment happy-dom
// 計画 v0.11 の受け入れテスト (wk が sha256 で固定する。変えない)
// 書きかけの夢が、日記やみんなの夢のタブを見に行って戻ると消える (Write は今のタブのときだけ描かれる)。
// 書きかけは Home の state (メモリの中だけ。保存しない) に持ち、タブを行き来しても残す。残せたら空にする。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ register: vi.fn(), login: vi.fn() }));
vi.mock("../../../src/passkey", () => pk);

import { button, click, render, setup, tab, teardown, type, type World } from "./app-harness";

let w: World;
beforeEach(() => {
  w = setup();
});
afterEach(teardown);

const area = (el: Element) => el.querySelector('section[aria-label="書く"] textarea') as HTMLTextAreaElement;

test("AC-1: 書きかけで日記とみんなの夢を見て戻っても、書きかけが残る", async () => {
  const el = await render();
  await type(area(el), "駅で走っていた");
  await tab(el, "日記");
  await tab(el, "みんなの夢");
  await tab(el, "書く");
  expect(area(el).value).toBe("駅で走っていた");
});

test("AC-2: 残せたら空になり、タブを行き来しても空のまま", async () => {
  const el = await render();
  await type(area(el), "駅で走っていた");
  await click(button(el.querySelector('section[aria-label="書く"]') as Element, "日記に残す"));
  await tab(el, "日記");
  await tab(el, "書く");
  expect(area(el).value).toBe("");
});

test("AC-3: 書きかけは端末にもサーバーにも置かない", async () => {
  const el = await render();
  await type(area(el), "駅で走っていた");
  await tab(el, "日記");
  expect(Object.keys(localStorage)).toEqual([]);
  expect(w.calls.filter((c) => c.includes("駅で走っていた"))).toEqual([]);
});
