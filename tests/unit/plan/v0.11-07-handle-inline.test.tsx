// @vitest-environment happy-dom
// 計画 v0.11 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 9 [design]: ユーザー名を変えるとき、入力欄・小さな保存ボタン・枠付きのエラーが縦に積まれ、頭の字の丸が縦の真ん中に浮く。
// 見本 (ui-mock.html 案 D のアカウントのシート) は丸の横に入力欄 1 つ。入力欄と「保存」を 1 行に並べ (折り返さない)、
// 断りの文は枠のない小さな字 (.hint) で下に出し、丸は上にそろえる。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ register: vi.fn(), login: vi.fn() }));
vi.mock("../../../src/passkey", () => pk);

import { button, click, dialog, render, setup, tab, teardown, type, type World } from "./app-harness";
import { prop } from "./v0.7-css";

let w: World;
beforeEach(() => {
  w = setup();
  w.routes.profile = (m) =>
    m === "PATCH"
      ? [409, { error: "その名前はもう使われている" }]
      : [200, { handle: "ねむいアザラシ", agreedVersion: 1, termsVersion: 1 }];
});
afterEach(teardown);

test("AC-1: 入力欄と「保存」は 1 つの行 (.name-row) に並び、断りの文はその行の外の .hint", async () => {
  const el = await render();
  await tab(el, "日記");
  await click(button(el, "アカウント"));
  const sheet = dialog("アカウント") as HTMLElement;
  await click(button(sheet, "ユーザー名を変える"));
  const row = sheet.querySelector("form.name .name-row") as HTMLElement;
  expect(row).not.toBeNull();
  expect(row.querySelector('input[aria-label="ユーザー名"]')).not.toBeNull();
  expect(button(row, "保存")).toBeTruthy();
  await type(sheet.querySelector('input[aria-label="ユーザー名"]'), "青いまくら");
  await click(button(sheet, "保存"));
  const alert = sheet.querySelector('form.name [role="alert"]') as HTMLElement;
  expect(alert).not.toBeNull();
  expect(alert.classList.contains("hint")).toBe(true);
  expect(alert.classList.contains("notice")).toBe(false);
  expect(row.contains(alert)).toBe(false);
});

test("AC-2: .name-row は横並びで折り返さず、入力欄が伸びる", () => {
  expect(prop(".name-row", "display")).toBe("flex");
  expect(prop(".name-row", "flex-wrap")).toBe("nowrap");
  expect(prop(".name-row .field", "flex")).toBe("1");
});

test("AC-3: .hint は枠と地のない --danger の小さな字 (--fs-s)", () => {
  expect(prop(".hint", "color")).toBe("var(--danger)");
  expect(prop(".hint", "font-size")).toBe("var(--fs-s)");
  expect(prop(".hint", "border")).toBeUndefined();
  expect(prop(".hint", "background")).toBeUndefined();
});

test("AC-4: .who は上にそろえる (align-items: flex-start)", () => {
  expect(prop(".who", "align-items")).toBe("flex-start");
});
