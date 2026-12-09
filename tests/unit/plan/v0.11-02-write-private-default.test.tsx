// @vitest-environment happy-dom
// 計画 v0.11 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 9: 書く画面で一度「みんなに公開」で残すと、公開範囲がそのまま残り、次に書く夢も公開になった (既定は自分だけ、に反する)。
// 残せたら公開範囲を「自分だけ」に戻す。失敗したときは選んだまま (書き直して送れるように)。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ register: vi.fn(), login: vi.fn() }));
vi.mock("../../../src/passkey", () => pk);

import { button, click, render, setup, teardown, type, type World } from "./app-harness";

let w: World;
beforeEach(() => {
  w = setup();
});
afterEach(teardown);

const write = (el: Element) => el.querySelector('section[aria-label="書く"]') as HTMLElement;
const pressed = (el: Element, name: string) =>
  button(write(el).querySelector('[role="group"][aria-label="公開範囲"]') as Element, name)?.getAttribute(
    "aria-pressed",
  );

test("AC-1: 公開で残せたら、公開範囲は「自分だけ」に戻り、ボタンは「日記に残す」", async () => {
  const el = await render();
  await type(write(el).querySelector("textarea"), "空を泳いでいた");
  await click(button(write(el), "みんなに公開"));
  await click(button(write(el), "残して公開する"));
  expect(w.calls.some((c) => c.startsWith("POST dreams") && c.includes('"isPublic":true'))).toBe(true);
  expect(pressed(el, "自分だけ")).toBe("true");
  expect(pressed(el, "みんなに公開")).toBe("false");
  await type(write(el).querySelector("textarea"), "次の夢");
  expect(button(write(el), "日記に残す")).toBeTruthy();
  await click(button(write(el), "日記に残す"));
  const posts = w.calls.filter((c) => c.startsWith("POST dreams"));
  expect(posts.at(-1)).toContain('"isPublic":false');
});

test("AC-2: 送れなかったときは「みんなに公開」のまま", async () => {
  w.routes.dreams = (m) => (m === "POST" ? [500, { error: "だめ" }] : [200, { dreams: [] }]);
  const el = await render();
  await type(write(el).querySelector("textarea"), "空を泳いでいた");
  await click(button(write(el), "みんなに公開"));
  await click(button(write(el), "残して公開する"));
  expect(pressed(el, "みんなに公開")).toBe("true");
});
