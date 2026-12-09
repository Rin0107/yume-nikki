// @vitest-environment happy-dom
// 計画 v0.1 の受け入れテスト (wk が sha256 で固定する。変えない)
// 持ち主: ユーザー名はタップしてその場で変える。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { button, click, dialog, render, setup, tab, teardown, type, type World } from "./app-harness";

let w: World;
let handle: string;
beforeEach(() => {
  w = setup();
  handle = "ねむいアザラシ";
  w.routes.profile = (m, body) => {
    if (m === "PATCH") {
      const h = (body as { handle: string }).handle;
      if (h === "青いまくら") return [409, { error: "その名前はもう使われている" }];
      handle = h;
      return [200, { ok: true }];
    }
    return [200, { handle, agreedVersion: 1, termsVersion: 1 }];
  };
});
afterEach(teardown);

const openSheet = async (el: Element) => {
  await tab(el, "日記");
  await click(el.querySelector('section[aria-label="日記"] button[aria-label="アカウント"]'));
  return dialog("アカウント") as HTMLElement;
};
const nameButton = (sheet: Element) =>
  sheet.querySelector<HTMLButtonElement>('button[aria-label="ユーザー名を変える"]');

test("AC-1: ユーザー名を押すとその場で入力欄になり、今の名前が入っている", async () => {
  const el = await render();
  const sheet = await openSheet(el);
  expect(nameButton(sheet)?.textContent?.trim()).toBe("ねむいアザラシ");
  await click(nameButton(sheet));
  const input = sheet.querySelector<HTMLInputElement>('input[aria-label="ユーザー名"]');
  expect(input?.value).toBe("ねむいアザラシ");
  expect(input?.maxLength).toBe(20);
  expect(document.activeElement).toBe(input);
});

test("AC-2: 変えて Enter (送信) で保存し、丸の頭の字も変わる", async () => {
  const el = await render();
  const sheet = await openSheet(el);
  await click(nameButton(sheet));
  await type(sheet.querySelector('input[aria-label="ユーザー名"]'), "夜ふかしのペンギン");
  const form = sheet.querySelector("form") as HTMLFormElement;
  await click(form.querySelector('button[type="submit"]'));
  expect(w.calls).toContain('PATCH profile {"handle":"夜ふかしのペンギン"}');
  expect(nameButton(sheet)?.textContent?.trim()).toBe("夜ふかしのペンギン");
  await click(button(sheet, "閉じる"));
  expect(el.querySelector('button[aria-label="アカウント"]')?.textContent?.trim()).toBe("夜");
});

test("AC-3: 断られたら (使われている名前など) 理由を出し、入力欄のまま", async () => {
  const el = await render();
  const sheet = await openSheet(el);
  await click(nameButton(sheet));
  await type(sheet.querySelector('input[aria-label="ユーザー名"]'), "青いまくら");
  await click(sheet.querySelector('form button[type="submit"]'));
  expect(sheet.querySelector('[role="alert"]')?.textContent).toBe("その名前はもう使われている");
  expect(sheet.querySelector('input[aria-label="ユーザー名"]')).not.toBeNull();
});
