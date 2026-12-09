// @vitest-environment happy-dom
// 計画 v0.11 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 9 [design]: 日記のカードの日付が全部「12月9日」と月付きで、上の段の「わたしの夢 · 12月」と重なって重い。
// 見本 (ui-mock.html 案 D の日記) はカードに「26日」だけ。今月 (端末の日付の月) の夢は「26日」、ほかの月は「10月31日」、
// ほかの年は「2025年10月31日」にする (src/Diary.tsx の dayLabel(dreamtOn, now))。
// v0.1-12・v0.7-11 の受け入れテストの「11月26日」の期待は、この task で「26日」に直す。
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ register: vi.fn(), login: vi.fn() }));
vi.mock("../../../src/passkey", () => pk);

import { dayLabel } from "../../../src/Diary";
import { render, setup, tab, teardown } from "./app-harness";

beforeEach(() => {
  setup();
});
afterEach(teardown);

test("AC-1: dayLabel は今月なら日だけ、ほかの月は月日、ほかの年は年月日", () => {
  const now = new Date(2026, 11, 9, 7, 0);
  expect(dayLabel("2026-12-09", now)).toBe("9日");
  expect(dayLabel("2026-12-01", now)).toBe("1日");
  expect(dayLabel("2026-11-30", now)).toBe("11月30日");
  expect(dayLabel("2025-12-09", now)).toBe("2025年12月9日");
});

test("AC-2: 日記のカード (2026-11-26 に開いた) は「26日」「26日」「25日」", async () => {
  const el = await render();
  await tab(el, "日記");
  const days = [...el.querySelectorAll('section[aria-label="日記"] .item .day > span:first-child')].map((s) =>
    s.textContent?.trim(),
  );
  expect(days).toEqual(["26日", "26日", "25日"]);
});

test("AC-3: 前の受け入れテストの「11月26日」の期待を直した", () => {
  expect(readFileSync("tests/unit/plan/v0.1-12-diary.test.tsx", "utf8")).not.toContain('"11月26日"');
  expect(readFileSync("tests/unit/plan/v0.7-11-diary-card.test.tsx", "utf8")).not.toContain('"11月26日"');
});
