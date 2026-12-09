// @vitest-environment happy-dom
// 計画 v0.7 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 5 [design]: 夢を消す確かめが、ブラウザの既定の confirm() で、アプリのシートになっていない。
// src/Confirm.tsx の確かめのシート (role="alertdialog"、「この夢を消しますか」) を使う。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { button, click, dialog, render, setup, tab, teardown, type World } from "./app-harness";

let w: World;
beforeEach(() => {
  w = setup();
});
afterEach(teardown);

const ask = () =>
  document.querySelector('[role="alertdialog"][aria-label="この夢を消しますか"]') as HTMLElement | null;
const start = async (el: Element) => {
  await tab(el, "日記");
  await click(el.querySelector('section[aria-label="日記"] [data-dream="d3"]'));
  await click(button(dialog("夢をなおす") as Element, "この夢を消す"));
};

test("AC-1: 「消す」はアプリの確かめを出す。「やめる」なら消さず、編集のシートは残る", async () => {
  const el = await render();
  await start(el);
  expect(confirm).not.toHaveBeenCalled();
  expect(ask()?.classList.contains("sheet")).toBe(true);
  await click(button(ask() as Element, "やめる"));
  expect(ask()).toBeNull();
  expect(dialog("夢をなおす")).not.toBeNull();
  expect(w.calls.filter((c) => c.startsWith("DELETE"))).toEqual([]);
});

test("AC-2: 確かめの「消す」で消し、編集のシートも閉じる", async () => {
  const el = await render();
  await start(el);
  const yes = button(ask() as Element, "消す");
  expect(yes?.classList.contains("danger")).toBe(true);
  await click(yes);
  expect(w.calls).toContain("DELETE dreams/d3");
  expect(ask()).toBeNull();
  expect(dialog("夢をなおす")).toBeNull();
});
