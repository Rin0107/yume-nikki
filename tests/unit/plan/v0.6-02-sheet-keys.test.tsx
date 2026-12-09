// @vitest-environment happy-dom
// 計画 v0.6 の受け入れテスト (wk が sha256 で固定する。変えない)
// 規約・ポリシーのシートは、開くと焦点がシートの中へ移り、Esc で閉じ、閉じると押したボタンに焦点が戻る。
import { act } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { button, click, dialog, render, settle, setup, teardown, type World } from "./app-harness";

let w: World;
beforeEach(() => {
  w = setup();
  w.routes.me = () => [401, { error: "ログインしていない" }];
});
afterEach(teardown);

const esc = async () => {
  await act(async () => {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  });
  await settle();
};

test("AC-1: 「利用規約」を押すと、焦点がシートの中に移る", async () => {
  const el = await render();
  await click(button(el, "利用規約"));
  const d = dialog("利用規約");
  expect(d).not.toBeNull();
  expect(d?.contains(document.activeElement)).toBe(true);
});

test("AC-2: Esc でシートが閉じ、焦点は「利用規約」のボタンに戻る", async () => {
  const el = await render();
  await click(button(el, "利用規約"));
  await esc();
  expect(dialog("利用規約")).toBeNull();
  expect(document.activeElement).toBe(button(el, "利用規約"));
});

test("AC-3: プライバシーポリシーも同じ。Esc 以外のキーでは閉じない", async () => {
  const el = await render();
  await click(button(el, "プライバシーポリシー"));
  await act(async () => {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true }));
  });
  await settle();
  expect(dialog("プライバシーポリシー")).not.toBeNull();
  await esc();
  expect(dialog("プライバシーポリシー")).toBeNull();
  expect(document.activeElement).toBe(button(el, "プライバシーポリシー"));
});
