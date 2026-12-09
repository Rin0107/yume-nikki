// @vitest-environment happy-dom
// 計画 v0.10 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 8 [design]: アカウントのシートの「ミュートしたユーザー」の行の右に、今の人数が出ない (見本は「2人」)。
// シートを開いたときに一覧を読み、行の右に --sub の字で「<n>人」を出す。行のボタンの aria-label は「ミュートしたユーザー」のまま。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { button, click, dialog, render, setup, tab, teardown, type World } from "./app-harness";

let w: World;
let mutes: { handle: string }[];
beforeEach(() => {
  w = setup();
  mutes = [{ handle: "青いまくら" }, { handle: "3時のクジラ" }];
  w.routes.mutes = (m, body) => {
    if (m === "DELETE") mutes = mutes.filter((x) => x.handle !== (body as { handle: string }).handle);
    return m === "GET" ? [200, { mutes }] : [200, { ok: true }];
  };
});
afterEach(teardown);

const openSheet = async (el: Element) => {
  await tab(el, "日記");
  await click(el.querySelector('section[aria-label="日記"] button[aria-label="アカウント"]'));
  return dialog("アカウント") as HTMLElement;
};

test("AC-1: シートを開くと、押さなくても「ミュートしたユーザー」の行の右に「2人」", async () => {
  const el = await render();
  const s = await openSheet(el);
  const row = button(s, "ミュートしたユーザー") as HTMLButtonElement;
  expect(row).toBeDefined();
  expect(row.querySelector("span")?.textContent).toBe("2人");
});

test("AC-2: ミュートをやめると人数が減る", async () => {
  const el = await render();
  const s = await openSheet(el);
  await click(button(s, "ミュートしたユーザー"));
  const li = s.querySelector('ul[aria-label="ミュートしたユーザー"] li') as HTMLElement;
  await click(button(li, "ミュートをやめる"));
  expect((button(s, "ミュートしたユーザー") as HTMLElement).querySelector("span")?.textContent).toBe("1人");
});

test("AC-3: 誰もいなければ「0人」", async () => {
  mutes = [];
  const el = await render();
  const s = await openSheet(el);
  expect((button(s, "ミュートしたユーザー") as HTMLElement).querySelector("span")?.textContent).toBe("0人");
});
