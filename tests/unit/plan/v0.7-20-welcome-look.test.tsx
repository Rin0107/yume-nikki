// @vitest-environment happy-dom
// 計画 v0.7 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 5 [design]: 最初の画面がタイトルと 1 行とボタンだけで、上半分に大きな空きがあり、
// アイコンも夜明けの絵もなく、アプリの第一印象が弱い。
// はじめの画面を main.welcome にし、縦の真ん中に アイコン (ホームに追加のアイコン) → 名前 → 一言 → ボタン。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { render, setup, teardown, type World } from "./app-harness";
import { prop } from "./v0.7-css";

let w: World;
beforeEach(() => {
  w = setup();
  w.routes.me = () => [401, { error: "ログインしていない" }];
});
afterEach(teardown);

test("AC-1: はじめの画面は main.welcome。先頭にアイコンの img.logo (飾りなので alt は空)", async () => {
  const el = await render();
  const main = el.querySelector("main.welcome") as HTMLElement;
  expect(main).not.toBeNull();
  const logo = main.firstElementChild as HTMLImageElement;
  expect(logo.tagName).toBe("IMG");
  expect(logo.classList.contains("logo")).toBe(true);
  expect(logo.getAttribute("src")).toBe("/icons/icon-192.png");
  expect(logo.getAttribute("alt")).toBe("");
  expect(logo.getAttribute("width")).toBe("96");
  expect(logo.getAttribute("height")).toBe("96");
});

test("AC-2: アイコンの次が h1「夢日記」(大きな字 .big)", async () => {
  const el = await render();
  const h1 = el.querySelector("main.welcome > img.logo + h1") as HTMLElement;
  expect(h1?.textContent).toBe("夢日記");
  expect(h1.classList.contains("big")).toBe(true);
});

test("AC-3: .welcome は画面の高さで縦の真ん中、文字は中央寄せ", () => {
  expect(prop(".welcome", "min-height")).toContain("100dvh");
  expect(prop(".welcome", "justify-content")).toBe("center");
  expect(prop(".welcome", "text-align")).toBe("center");
});

test("AC-4: .logo は角丸 (--r-sheet) で中央に置き、.welcome h1 は --fs-xl", () => {
  expect(prop(".logo", "border-radius")).toBe("var(--r-sheet)");
  expect(prop(".logo", "align-self")).toBe("center");
  expect(prop(".welcome h1", "font-size")).toBe("var(--fs-xl)");
});
