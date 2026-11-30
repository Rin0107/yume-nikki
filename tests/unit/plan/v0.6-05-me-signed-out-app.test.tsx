// @vitest-environment happy-dom
// 計画 v0.6 の受け入れテスト (wk が sha256 で固定する。変えない)
// /api/me が signedIn: false なら、はじめの画面を出し、プロフィールを読みに行かない。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ register: vi.fn(), login: vi.fn() }));
vi.mock("../../../src/passkey", () => pk);

import { api } from "../../../src/client";
import { button, render, setup, teardown, type World } from "./app-harness";

let w: World;
beforeEach(() => {
  w = setup();
  w.routes.me = () => [200, { signedIn: false }];
});
afterEach(teardown);

test("AC-4: signedIn: false で、はじめの画面 (はじめる・パスキーでログイン)。profile は呼ばない", async () => {
  const el = await render();
  expect(button(el, "はじめる")).toBeDefined();
  expect(button(el, "パスキーでログイン")).toBeDefined();
  expect(w.calls.filter((c) => c.startsWith("GET profile"))).toEqual([]);
});

test("AC-5: api.me() は signedIn: false を受け取れる", async () => {
  await expect(api.me()).resolves.toEqual({ signedIn: false });
});
