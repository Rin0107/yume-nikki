// @vitest-environment happy-dom
// 計画 v0.1 の受け入れテスト (wk が sha256 で固定する。変えない)
// 持ち主: 日記の右上に自分のユーザー名の頭の字の丸。タップすると下からシート
// (ユーザー名・地域・ミュートしたユーザー・データをダウンロード・ログイン (Google)・アカウントを削除)。規約とポリシーもここから読める。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { button, click, dialog, render, setup, tab, teardown, type World } from "./app-harness";

let w: World;
beforeEach(() => {
  w = setup();
});
afterEach(teardown);

const openSheet = async (el: Element) => {
  await tab(el, "日記");
  const me = el.querySelector<HTMLButtonElement>(
    'section[aria-label="日記"] button[aria-label="アカウント"]',
  );
  expect(me?.textContent?.trim()).toBe("ね");
  await click(me);
  return dialog("アカウント") as HTMLElement;
};

test("AC-1: 日記の右上の丸 (ユーザー名の頭の字) を押すと、アカウントのシートにユーザー名が出る", async () => {
  const el = await render();
  const sheet = await openSheet(el);
  expect(sheet).not.toBeNull();
  expect(sheet.textContent).toContain("ねむいアザラシ");
});

test("AC-2: シートの項目は決まった言葉 (補足の説明文なし)", async () => {
  const el = await render();
  const sheet = await openSheet(el);
  for (const name of [
    "ミュートしたユーザー",
    "ログアウト",
    "アカウントを削除",
    "利用規約",
    "プライバシーポリシー",
    "閉じる",
  ])
    expect(button(sheet, name), name).toBeDefined();
  const dl = sheet.querySelector<HTMLAnchorElement>('a[href="/api/export"]');
  expect(dl?.textContent?.trim()).toBe("データをダウンロード");
  expect(dl?.getAttribute("download")).toBe("yume-nikki.json");
  expect(sheet.querySelectorAll("p").length).toBe(0);
});

test("AC-3: シートから規約を読める", async () => {
  const el = await render();
  const sheet = await openSheet(el);
  await click(button(sheet, "利用規約"));
  expect(dialog("利用規約")).not.toBeNull();
});

test("AC-4: ログアウトで、はじめの画面に戻る", async () => {
  const el = await render();
  const sheet = await openSheet(el);
  await click(button(sheet, "ログアウト"));
  expect(w.calls).toContain("POST auth/logout");
  expect(button(el, "Google ではじめる")).toBeDefined();
});

test("AC-5: アカウントを削除は確かめてから消し、はじめの画面に戻る。止めれば消さない", async () => {
  const el = await render();
  let sheet = await openSheet(el);
  const ask = () => document.querySelector('[role="alertdialog"]') as HTMLElement;
  await click(button(sheet, "アカウントを削除"));
  await click(button(ask(), "やめる"));
  expect(w.calls).not.toContain("DELETE account");
  sheet = dialog("アカウント") as HTMLElement;
  await click(button(sheet, "アカウントを削除"));
  await click(button(ask(), "削除する"));
  expect(w.calls).toContain("DELETE account");
  expect(button(el, "Google ではじめる")).toBeDefined();
});
