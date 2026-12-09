// @vitest-environment happy-dom
// 計画 v0.5 の受け入れテスト (wk が sha256 で固定する。変えない)
// 「書く」の画面を見本 (ui-mock.html の案 D 夜と夜明け、「書く」) の部品で組む。
// 部品は docs/design-system.md の class だけ。生の style は書かない。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { button, render, setup, teardown } from "./app-harness";

beforeEach(() => {
  setup();
});
afterEach(teardown);

const writeScreen = (el: Element) => el.querySelector('section[aria-label="書く"]') as HTMLElement;

test("AC-1: 上の段 (.sky) に今日の日付「11.26 THU」と、日の出のあとは「おはよう · 日の出 H:MM」", async () => {
  const el = await render();
  const sky = writeScreen(el).querySelector(".sky");
  expect(sky?.textContent).toContain("11.26 THU");
  expect(sky?.textContent).toMatch(/おはよう · 日の出 \d{1,2}:\d{2}/);
});

test("AC-2: 問いかけは .big、入力欄は .well、公開範囲は .toggle、送るボタンは .btn", async () => {
  const el = await render();
  const s = writeScreen(el);
  expect(s.querySelector(".big")?.textContent?.replace(/\s/g, "")).toBe("どんな夢を見ていましたか");
  expect(s.querySelector('textarea[aria-label="夢"]')?.classList.contains("well")).toBe(true);
  expect(s.querySelector('[role="group"][aria-label="公開範囲"]')?.classList.contains("toggle")).toBe(true);
  expect(button(s, "日記に残す")?.classList.contains("btn")).toBe(true);
});

test("AC-3: 下のタブは nav.tabs。画面の中に生の style 属性と repo 名がない", async () => {
  const el = await render();
  expect(el.querySelector('nav[aria-label="画面"]')?.classList.contains("tabs")).toBe(true);
  expect(el.querySelectorAll("[style]").length).toBe(0);
  expect(el.textContent).not.toContain("yume-nikki");
});
