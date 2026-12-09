// @vitest-environment happy-dom
// 計画 v0.7 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 5 [design]: 書く画面の日の出の行に、見本の月・太陽の丸い印がない。
// 見本 (案 D の .sun): 9px の丸。夜明けは --acc で塗った丸 (太陽)、夜は内側の影で欠けた月。
// 書く画面の「日の出 …」と、みんなの夢の上の段の「朝 / 夜」の両方に付ける。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { render, setup, tab, teardown } from "./app-harness";
import { prop } from "./v0.7-css";

beforeEach(() => {
  setup();
});
afterEach(teardown);

test("AC-1: 書く画面の .sky の右は .sun で、先頭に <i aria-hidden>、続けて日の出の文字", async () => {
  const el = await render();
  const sun = el.querySelector('section[aria-label="書く"] .sky .sun') as HTMLElement;
  expect(sun).not.toBeNull();
  expect(sun.firstElementChild?.tagName).toBe("I");
  expect(sun.firstElementChild?.getAttribute("aria-hidden")).toBe("true");
  expect(sun.textContent).toContain("日の出");
});

test("AC-2: みんなの夢の .sky の右も .sun (「朝」か「夜」)", async () => {
  const el = await render();
  await tab(el, "みんなの夢");
  const sun = el.querySelector('section[aria-label="みんなの夢"] .sky .sun') as HTMLElement;
  expect(sun?.querySelector("i")).not.toBeNull();
  expect(["朝", "夜"]).toContain(sun.textContent?.trim());
});

test("AC-3: .sun i は 9px の丸で --acc。夜 (data-sky が dawn でない) は塗らずに内側の影で月", () => {
  expect(prop(".sun", "display")).toBe("inline-flex");
  expect(prop(".sun i", "width")).toBe("9px");
  expect(prop(".sun i", "height")).toBe("9px");
  expect(prop(".sun i", "border-radius")).toBe("50%");
  expect(prop(".sun i", "background")).toBe("var(--acc)");
  expect(prop(':root:not([data-sky="dawn"]) .sun i', "background")).toBe("transparent");
  expect(prop(':root:not([data-sky="dawn"]) .sun i', "box-shadow")).toBe("inset -3px 0 0 0 var(--acc)");
});
