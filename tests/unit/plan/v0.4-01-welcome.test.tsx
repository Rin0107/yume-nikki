// @vitest-environment happy-dom
// 計画 v0.4 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 2 (2026-11-29): ようこその画面に開発用の goal の文がそのまま出ていて、見出しも英字の yume-nikki だった。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { render, setup, teardown, type World } from "./app-harness";

let w: World;
beforeEach(() => {
  w = setup();
  w.routes.me = () => [401, { error: "ログインしていない" }];
});
afterEach(teardown);

test("AC-1: 見出しは「夢日記」で、英字の yume-nikki は画面の文字に出ない", async () => {
  const el = await render();
  expect(el.querySelector("h1")?.textContent).toBe("夢日記");
  expect(el.textContent).not.toContain("yume-nikki");
});

test("AC-2: 開発用の goal の文 (data-testid=goal) を出さず、一言のキャッチを出す", async () => {
  const el = await render();
  expect(el.querySelector('[data-testid="goal"]')).toBeNull();
  expect(el.textContent).not.toContain("規約に同意してパスキーでログインし");
  expect(el.querySelector("h1 + p")?.textContent).toBe("起きてすぐの夢の断片を、10 秒で残す");
});

// 2026-12-09 持ち主の決定でログインは Google だけ。「はじめる」「パスキーでログイン」は「Google ではじめる」1 つに
test("AC-3: Google ではじめるのボタンと、規約のリンクは残る", async () => {
  const el = await render();
  const names = [...el.querySelectorAll("button")].map((b) => b.textContent?.trim());
  expect(names).toContain("Google ではじめる");
  expect(names).not.toContain("パスキーでログイン");
  expect(el.textContent).toContain("利用規約");
});
