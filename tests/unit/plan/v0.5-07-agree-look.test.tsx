// @vitest-environment happy-dom
// 計画 v0.5 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 3 (2026-11-30): 同意の画面で規約のボタンとチェックボックスが同じ行に詰まって崩れていた。
// 同意の画面と規約・ポリシーのシートも案 D の部品で組む。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { button, click, dialog, render, setup, teardown, type World } from "./app-harness";

let w: World;
beforeEach(() => {
  w = setup();
  w.routes.profile = () => [200, { handle: "ねむいアザラシ", agreedVersion: 0, termsVersion: 1 }];
});
afterEach(teardown);

test("AC-1: 「同意してはじめる」は .btn。規約・ポリシーのボタンは .btn-sub。チェックの行は label.field", async () => {
  const el = await render();
  const main = el.querySelector('main[aria-label="同意"]') as HTMLElement;
  expect(button(main, "同意してはじめる")?.classList.contains("btn")).toBe(true);
  expect(button(main, "利用規約")?.classList.contains("btn-sub")).toBe(true);
  expect(button(main, "プライバシーポリシー")?.classList.contains("btn-sub")).toBe(true);
  const box = main.querySelector('input[type="checkbox"]');
  expect(box?.closest("label")?.classList.contains("field")).toBe(true);
});

test("AC-2: 規約のシートは .veil の中の .sheet で、上に .grab。「閉じる」は .btn-sub", async () => {
  const el = await render();
  await click(button(el, "利用規約"));
  const sheet = dialog("利用規約") as HTMLElement;
  expect(sheet.classList.contains("sheet")).toBe(true);
  expect(sheet.parentElement?.classList.contains("veil")).toBe(true);
  expect(sheet.firstElementChild?.classList.contains("grab")).toBe(true);
  expect(button(sheet, "閉じる")?.classList.contains("btn-sub")).toBe(true);
  expect(el.querySelectorAll("[style]").length).toBe(0);
});
