// @vitest-environment happy-dom
// 計画 v0.10 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 8 [design]: アカウントのシートの「パスキー」の行の右が「登録済み」で、見本の「この端末」と違う。
// 行の右の字を「この端末」にする (v0.7-17 の AC-2 の期待も「この端末」に直す)。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ register: vi.fn(), login: vi.fn() }));
vi.mock("../../../src/passkey", () => pk);

import { click, dialog, render, setup, tab, teardown } from "./app-harness";

beforeEach(() => {
  setup();
});
afterEach(teardown);

test("AC-1: 「パスキー」の行の右は「この端末」", async () => {
  const el = await render();
  await tab(el, "日記");
  await click(el.querySelector('section[aria-label="日記"] button[aria-label="アカウント"]'));
  const rows = dialog("アカウント")?.querySelector(".rows") as HTMLElement;
  const row = [...rows.querySelectorAll(".row")].find((r) => r.textContent?.startsWith("パスキー"));
  expect(row?.querySelector("span")?.textContent).toBe("この端末");
  expect(dialog("アカウント")?.textContent).not.toContain("登録済み");
});
