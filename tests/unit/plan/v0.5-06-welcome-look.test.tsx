// @vitest-environment happy-dom
// 計画 v0.5 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 3 (2026-11-30): ようこその画面がブラウザの既定のボタンのまま詰まって並び、説明の文がある。
// 見本にない画面も案 D の部品で組む (主のボタンは .btn、ほかは .btn-sub)。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { button, render, setup, teardown, type World } from "./app-harness";

let w: World;
beforeEach(() => {
  w = setup();
  w.routes.me = () => [401, { error: "ログインしていない" }];
});
afterEach(teardown);

// 2026-12-09 持ち主の決定でログインは Google だけ (「はじめる」と「パスキーでログイン」は「Google ではじめる」1 つ)
test("AC-1: 「Google ではじめる」は .btn、規約・ポリシーは .btn-sub", async () => {
  const el = await render();
  expect(button(el, "Google ではじめる")?.classList.contains("btn")).toBe(true);
  for (const n of ["利用規約", "プライバシーポリシー"])
    expect(button(el, n)?.classList.contains("btn-sub"), n).toBe(true);
});

test("AC-2: 使い方を文字で説明しない (ログインの説明の文がない)。生の style がない", async () => {
  const el = await render();
  expect(el.textContent).not.toContain("パスワードもメールアドレスも要りません");
  expect(el.querySelectorAll("[style]").length).toBe(0);
});
