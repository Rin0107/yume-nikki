// @vitest-environment happy-dom
// 計画 v0.5 の受け入れテスト (wk が sha256 で固定する。変えない)
// 失敗の表示も案 D の部品で組む (知らせは .notice、もう一度は .btn)。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { button, click, render, setup, teardown, type World } from "./app-harness";

let w: World;
beforeEach(() => {
  w = setup();
});
afterEach(teardown);

test("AC-1: プロフィールが読めないと、.notice の知らせと .btn の「もう一度読む」", async () => {
  w.routes.profile = () => [500, { error: "読めなかった" }];
  const el = await render();
  const alert = el.querySelector('[role="alert"]');
  expect(alert?.classList.contains("notice")).toBe(true);
  expect(button(el, "もう一度読む")?.classList.contains("btn")).toBe(true);
});

test("AC-2: もう一度読んで読めれば、書く画面に進む", async () => {
  w.routes.profile = () => [500, { error: "読めなかった" }];
  const el = await render();
  w.routes.profile = () => [200, { handle: "ねむいアザラシ", agreedVersion: 1, termsVersion: 1 }];
  await click(button(el, "もう一度読む"));
  expect(el.querySelector('section[aria-label="書く"]')).not.toBeNull();
});

test("AC-3: 読み込み中は main[aria-busy] の中に .empty の「読み込み中」", async () => {
  // サーバーが返事をしないまま (読み込み中から進まない)
  vi.stubGlobal(
    "fetch",
    vi.fn(() => new Promise<Response>(() => {})),
  );
  const el = await render();
  const busy = el.querySelector('main[aria-busy="true"]');
  expect(busy?.querySelector(".empty")?.textContent).toContain("読み込み中");
});
