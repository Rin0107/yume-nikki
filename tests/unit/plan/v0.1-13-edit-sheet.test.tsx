// @vitest-environment happy-dom
// 計画 v0.1 の受け入れテスト (wk が sha256 で固定する。変えない)
// 持ち主: 日記の夢をタップすると下から編集のシートが出て、文の直し・公開範囲の切り替え・消すができる。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { button, click, dialog, render, setup, tab, teardown, type, type World } from "./app-harness";

let w: World;
beforeEach(() => {
  w = setup();
});
afterEach(teardown);

const open = async (el: Element, id: string) => {
  await tab(el, "日記");
  await click(el.querySelector(`button[data-dream="${id}"]`));
  return dialog("夢をなおす") as HTMLElement;
};

test("AC-1: 夢を押すと「夢をなおす」のシートが出て、本文と公開範囲が今の値", async () => {
  const el = await render();
  const sheet = await open(el, "d2");
  expect(sheet).not.toBeNull();
  expect(sheet.querySelector<HTMLTextAreaElement>('textarea[aria-label="夢"]')?.value).toBe(
    "エレベーターが横に動いて、知らない駅に着いた",
  );
  const g = sheet.querySelector('[role="group"][aria-label="公開範囲"]') as Element;
  expect(button(g, "みんなに公開")?.getAttribute("aria-pressed")).toBe("true");
});

test("AC-2: 直して「保存」を押すと、変えた本文と公開範囲を送ってシートが閉じる", async () => {
  const el = await render();
  const sheet = await open(el, "d1");
  await type(
    sheet.querySelector('textarea[aria-label="夢"]'),
    "海の上の学校。先生が猫だった。廊下が波でゆれていた",
  );
  await click(
    button(sheet.querySelector('[role="group"][aria-label="公開範囲"]') as Element, "みんなに公開"),
  );
  await click(button(sheet, "保存"));
  expect(w.calls).toContain(
    'PATCH dreams/d1 {"body":"海の上の学校。先生が猫だった。廊下が波でゆれていた","isPublic":true}',
  );
  expect(dialog("夢をなおす")).toBeNull();
});

test("AC-3: 個人が分かることを書いて保存しようとすると、送らずに知らせる", async () => {
  const el = await render();
  const sheet = await open(el, "d1");
  await type(sheet.querySelector('textarea[aria-label="夢"]'), "yume@example.com に送った");
  await click(button(sheet, "保存"));
  expect(w.calls.filter((c) => c.startsWith("PATCH"))).toEqual([]);
  expect(sheet.querySelector('[role="alert"]')?.textContent).toBe(
    "個人が分かること (メールアドレス) は書けません",
  );
});

test("AC-4: 「消す」は確かめてから消し、シートが閉じる。確かめで止めれば消さない", async () => {
  const el = await render();
  let sheet = await open(el, "d3");
  await click(button(sheet, "この夢を消す"));
  await click(button(document.querySelector('[role="alertdialog"]') as Element, "やめる"));
  expect(w.calls.filter((c) => c.startsWith("DELETE"))).toEqual([]);
  sheet = dialog("夢をなおす") as HTMLElement;
  await click(button(sheet, "この夢を消す"));
  await click(button(document.querySelector('[role="alertdialog"]') as Element, "消す"));
  expect(w.calls).toContain("DELETE dreams/d3");
  expect(dialog("夢をなおす")).toBeNull();
});

test("AC-5: 「やめる」で何も送らずに閉じる", async () => {
  const el = await render();
  const sheet = await open(el, "d1");
  await click(button(sheet, "やめる"));
  expect(dialog("夢をなおす")).toBeNull();
  expect(w.calls.filter((c) => /^(PATCH|DELETE)/.test(c))).toEqual([]);
});
