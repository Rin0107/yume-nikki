// @vitest-environment happy-dom
// 計画 v0.10 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 8 [design]: ミュートの一覧が空のときの「いません」が、行の左の余白なしで端に貼り付く。
// 空の行は li.empty にして、ほかの空の表示と同じ --sub の字で、左右に --sp-2 の余白を取る。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { button, click, dialog, render, setup, tab, teardown, type World } from "./app-harness";
import { prop } from "./v0.7-css";

let w: World;
beforeEach(() => {
  w = setup();
  w.routes.mutes = (m) => (m === "GET" ? [200, { mutes: [] }] : [200, { ok: true }]);
});
afterEach(teardown);

test("AC-1: 空の一覧は li.empty の「いません」", async () => {
  const el = await render();
  await tab(el, "日記");
  await click(el.querySelector('section[aria-label="日記"] button[aria-label="アカウント"]'));
  const s = dialog("アカウント") as HTMLElement;
  await click(button(s, "ミュートしたユーザー"));
  const li = s.querySelector('ul[aria-label="ミュートしたユーザー"] li') as HTMLElement;
  expect(li.classList.contains("empty")).toBe(true);
  expect(li.textContent).toBe("いません");
});

test("AC-2: .mutes .empty は --sub の字で、左右に --sp-2 の余白", () => {
  expect(prop(".mutes .empty", "color")).toBe("var(--sub)");
  expect(prop(".mutes .empty", "padding")).toBe("var(--sp-1) var(--sp-2)");
});
