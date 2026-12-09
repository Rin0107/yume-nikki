// @vitest-environment happy-dom
// 計画 v0.7 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 5 [design]: アカウントを削除の確かめが、ブラウザの既定の confirm() で、アプリのシートになっていない。
// 確かめは src/Confirm.tsx の部品: .veil の中の .sheet (role="alertdialog"、aria-label は問い)。
// 主の操作は .btn.danger、やめるは .btn-sub。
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
  document.querySelector('[role="alertdialog"][aria-label="アカウントを削除しますか"]') as HTMLElement | null;
const start = async (el: Element) => {
  await tab(el, "日記");
  await click(el.querySelector('section[aria-label="日記"] button[aria-label="アカウント"]'));
  await click(button(dialog("アカウント") as Element, "アカウントを削除"));
};

test("AC-1: 「アカウントを削除」を押すと、ブラウザの confirm ではなくアプリの確かめのシートが出る", async () => {
  const el = await render();
  await start(el);
  expect(confirm).not.toHaveBeenCalled();
  const a = ask();
  expect(a).not.toBeNull();
  expect(a?.classList.contains("sheet")).toBe(true);
  expect(a?.parentElement?.classList.contains("veil")).toBe(true);
  expect(button(a as Element, "削除する")?.className).toContain("btn");
  expect(button(a as Element, "削除する")?.classList.contains("danger")).toBe(true);
  expect(button(a as Element, "やめる")?.classList.contains("btn-sub")).toBe(true);
  expect(w.calls).not.toContain("DELETE account");
});

test("AC-2: 「やめる」で確かめが閉じ、何も消さない", async () => {
  const el = await render();
  await start(el);
  await click(button(ask() as Element, "やめる"));
  expect(ask()).toBeNull();
  expect(w.calls).not.toContain("DELETE account");
  expect(dialog("アカウント")).not.toBeNull();
});

test("AC-3: 「削除する」で消して、はじめの画面に戻る", async () => {
  const el = await render();
  await start(el);
  await click(button(ask() as Element, "削除する"));
  expect(w.calls).toContain("DELETE account");
  expect(button(el, "Google ではじめる")).toBeDefined();
});

test("AC-4: src/Confirm.tsx が Confirm を出す", async () => {
  const mod = await import("../../../src/Confirm");
  expect(typeof mod.Confirm).toBe("function");
});
