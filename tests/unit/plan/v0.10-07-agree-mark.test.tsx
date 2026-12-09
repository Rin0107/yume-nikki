// @vitest-environment happy-dom
// 計画 v0.10 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 8 [design]: 同意の画面に案 D の印 (アプリのアイコン) がなく、見出しとチェックとボタンだけ。チェックの文の最後の 1 字だけが次の行に落ちる。
// はじめの画面と同じ .logo (アイコン) を見出しの上に置く。.field の文は text-wrap: pretty で 1 字だけの行を作らない。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { render, setup, teardown, type World } from "./app-harness";
import { prop } from "./v0.7-css";

let w: World;
beforeEach(() => {
  w = setup();
  w.routes.profile = () => [200, { handle: "ねむいアザラシ", agreedVersion: 0, termsVersion: 1 }];
});
afterEach(teardown);

test("AC-1: 同意の画面の最初は img.logo (alt は空・96px)、その次が見出し h1", async () => {
  const el = await render();
  const main = el.querySelector('main[aria-label="同意"]') as HTMLElement;
  expect(main).not.toBeNull();
  const first = main.firstElementChild as HTMLImageElement;
  expect(first.tagName).toBe("IMG");
  expect(first.classList.contains("logo")).toBe(true);
  expect(first.getAttribute("alt")).toBe("");
  expect(first.getAttribute("width")).toBe("96");
  expect(first.nextElementSibling?.tagName).toBe("H1");
});

test("AC-2: .field の文は text-wrap: pretty", () => {
  expect(prop(".field", "text-wrap")).toBe("pretty");
});
