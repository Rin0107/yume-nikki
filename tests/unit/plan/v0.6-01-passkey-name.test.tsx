// @vitest-environment happy-dom
// 計画 v0.6 の受け入れテスト (wk が sha256 で固定する。変えない)
// パスキーの名前は repo 名でなくアプリの名前「夢日記」(持ち主: 端末の一覧にはアプリの名前で出る)。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ register: vi.fn(), login: vi.fn() }));
vi.mock("../../../src/passkey", () => pk);

import { button, click, render, setup, teardown, type World } from "./app-harness";

let w: World;
beforeEach(() => {
  w = setup();
  w.routes.me = () => [401, { error: "ログインしていない" }];
});
afterEach(teardown);

test("AC-1: 「はじめる」は「夢日記」の名前でパスキーを作る (yume-nikki ではない)", async () => {
  pk.register.mockResolvedValue(undefined);
  const el = await render();
  await click(button(el, "はじめる"));
  expect(pk.register).toHaveBeenCalledWith("夢日記");
  expect(pk.register).not.toHaveBeenCalledWith("yume-nikki");
});
