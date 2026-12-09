// @vitest-environment happy-dom
// 計画 v0.7 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 5 [design]: アカウントのシートに見本の頭文字の丸がなく、見本の「パスキー」の行もない。
// 見本 (案 D のアカウント): シートの上に .who (40px の頭の字の丸 .me + ユーザー名)。.rows に「パスキー」の行 (右に「この端末」)。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { click, dialog, render, setup, tab, teardown } from "./app-harness";
import { prop } from "./v0.7-css";

beforeEach(() => {
  setup();
});
afterEach(teardown);

const open = async (el: Element) => {
  await tab(el, "日記");
  await click(el.querySelector('section[aria-label="日記"] button[aria-label="アカウント"]'));
  return dialog("アカウント") as HTMLElement;
};

test("AC-1: シートの .grab の次が .who。中に頭の字の丸 (.me、飾り) とユーザー名を変えるボタン", async () => {
  const el = await render();
  const s = await open(el);
  const who = [...s.children].find((c) => c.classList.contains("who")) as HTMLElement;
  expect(who).not.toBeNull();
  expect(who.previousElementSibling?.classList.contains("grab")).toBe(true);
  const me = who.querySelector(".me") as HTMLElement;
  expect(me.tagName).toBe("SPAN");
  expect(me.getAttribute("aria-hidden")).toBe("true");
  expect(me.textContent).toBe("ね");
  expect(who.querySelector('button[aria-label="ユーザー名を変える"]')?.textContent?.trim()).toBe(
    "ねむいアザラシ",
  );
});

// 2026-12-09 持ち主の決定でログインは Google だけ。「パスキー / この端末」の行は「ログイン / Google」に
test("AC-2: .rows に「ログイン」の行 (押せない div.row、右に「Google」)", async () => {
  const el = await render();
  const s = await open(el);
  const row = [...s.querySelectorAll(".rows > .row")].find((r) => r.textContent?.startsWith("ログイン"));
  expect(row?.tagName).toBe("DIV");
  expect(row?.querySelector("span")?.textContent).toBe("Google");
  expect(s.textContent).not.toContain("パスキー");
});

test("AC-3: .who は横並び、中の .me は 40px の丸", () => {
  expect(prop(".who", "display")).toBe("flex");
  expect(prop(".who", "align-items")).toBe("center");
  expect(prop(".who .me", "width")).toBe("40px");
  expect(prop(".who .me", "height")).toBe("40px");
  expect(prop(".who .me", "font-size")).toBe("var(--fs-l)");
});
