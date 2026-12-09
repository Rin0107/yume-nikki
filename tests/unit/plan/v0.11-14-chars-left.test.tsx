// @vitest-environment happy-dom
// 計画 v0.11 の受け入れテスト (wk が sha256 で固定する。変えない)
// 夢は 500 字まで (textarea の maxLength)。上限に近づいても何も見えず、急に打てなくなる。
// 残り 50 字以下になったら、書く欄の下に「あと N 字」を小さく出す (.count、aria-live=polite)。それより前は出さない。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ register: vi.fn(), login: vi.fn() }));
vi.mock("../../../src/passkey", () => pk);

import { render, setup, teardown, type } from "./app-harness";
import { prop } from "./v0.7-css";

beforeEach(() => {
  setup();
});
afterEach(teardown);

const write = (el: Element) => el.querySelector('section[aria-label="書く"]') as HTMLElement;

test("AC-1: 450 字までは出ない", async () => {
  const el = await render();
  await type(write(el).querySelector("textarea"), "あ".repeat(449));
  expect(write(el).querySelector(".count")).toBeNull();
});

test("AC-2: 450 字で「あと 50 字」、500 字で「あと 0 字」", async () => {
  const el = await render();
  await type(write(el).querySelector("textarea"), "あ".repeat(450));
  const c = write(el).querySelector(".count");
  expect(c?.textContent?.trim()).toBe("あと 50 字");
  expect(c?.getAttribute("aria-live")).toBe("polite");
  await type(write(el).querySelector("textarea"), "あ".repeat(500));
  expect(write(el).querySelector(".count")?.textContent?.trim()).toBe("あと 0 字");
});

test("AC-3: .count は --sub の小さな字 (--fs-xs) で右寄せ", () => {
  expect(prop(".count", "color")).toBe("var(--sub)");
  expect(prop(".count", "font-size")).toBe("var(--fs-xs)");
  expect(prop(".count", "text-align")).toBe("right");
});
