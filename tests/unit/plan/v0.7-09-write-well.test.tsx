// @vitest-environment happy-dom
// 計画 v0.7 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 5 [design]: 書く画面の入力欄が見本より低い (見本は残りの高さいっぱい)。右下に大きさ変更のつまみ。
// 余白が詰まっている (日付の行と見出しがくっつき、公開範囲とボタンの間がない)。
// 書く画面を .write にし、縦に並べて間を --sp-3 に、入力欄は残りの高さいっぱい (flex: 1)・つまみなし。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { render, setup, teardown } from "./app-harness";
import { prop } from "./v0.7-css";

beforeEach(() => {
  setup();
});
afterEach(teardown);

test("AC-1: 書く画面の section は .write", async () => {
  const el = await render();
  expect(el.querySelector('section[aria-label="書く"]')?.classList.contains("write")).toBe(true);
});

test("AC-2: .write は縦の flex、間は --sp-3、高さは画面の残り (100dvh を使う)", () => {
  expect(prop(".write", "display")).toBe("flex");
  expect(prop(".write", "flex-direction")).toBe("column");
  expect(prop(".write", "gap")).toBe("var(--sp-3)");
  expect(prop(".write", "min-height")).toContain("100dvh");
});

test("AC-3: .write .well は残りの高さいっぱい (flex: 1) で、つまみなし (resize: none)", () => {
  expect(prop(".write .well", "flex")).toBe("1");
  expect(prop(".write .well", "resize")).toBe("none");
});
