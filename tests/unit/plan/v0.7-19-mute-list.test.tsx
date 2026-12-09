// @vitest-environment happy-dom
// 計画 v0.7 の受け入れテスト (v0.6 の #161 を分け直した) (wk が sha256 で固定する。変えない)
// アカウントのシートの「ミュートしたユーザー」: 一覧を見て、ミュートを外せる。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { button, click, dialog, render, setup, tab, teardown, type World } from "./app-harness";

let w: World;
let mutes: { handle: string }[];
beforeEach(() => {
  w = setup();
  mutes = [{ handle: "青いまくら" }, { handle: "3時のクジラ" }];
  w.routes.mutes = (m, body) => {
    if (m === "DELETE") mutes = mutes.filter((x) => x.handle !== (body as { handle: string }).handle);
    return m === "GET" ? [200, { mutes }] : [200, { ok: true }];
  };
});
afterEach(teardown);

const openList = async (el: Element) => {
  await tab(el, "日記");
  await click(el.querySelector('section[aria-label="日記"] button[aria-label="アカウント"]'));
  await click(button(dialog("アカウント") as Element, "ミュートしたユーザー"));
  return dialog("アカウント")?.querySelector('ul[aria-label="ミュートしたユーザー"]') as HTMLElement;
};

test("AC-1: 「ミュートしたユーザー」を押すと、ミュートした人の名前が並ぶ", async () => {
  const el = await render();
  const list = await openList(el);
  expect(w.calls).toContain("GET mutes");
  expect([...list.querySelectorAll("li")].map((li) => li.querySelector("span")?.textContent)).toEqual([
    "青いまくら",
    "3時のクジラ",
  ]);
});

test("AC-2: 「ミュートをやめる」を押すとその人を外し、一覧から消える", async () => {
  const el = await render();
  const list = await openList(el);
  const li = [...list.querySelectorAll("li")][0] as HTMLElement;
  await click(button(li, "ミュートをやめる"));
  expect(w.calls).toContain('DELETE mutes {"handle":"青いまくら"}');
  const now = dialog("アカウント")?.querySelector('ul[aria-label="ミュートしたユーザー"]') as HTMLElement;
  expect([...now.querySelectorAll("li span")].map((s) => s.textContent)).toEqual(["3時のクジラ"]);
});

test("AC-3: 誰もミュートしていなければ「いません」", async () => {
  mutes = [];
  const el = await render();
  const list = await openList(el);
  expect(list.textContent).toContain("いません");
});
