// @vitest-environment happy-dom
// 計画 v0.1 の受け入れテスト (wk が sha256 で固定する。変えない)
// 荒らし対策の画面: 公開の夢ごとに「その他」から「通報する」「この人をミュート」。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { FEED, button, click, render, setup, tab, teardown, type World } from "./app-harness";

let w: World;
beforeEach(() => {
  w = setup();
});
afterEach(teardown);

const card = (el: Element, id: string) => el.querySelector(`article[data-dream="${id}"]`) as HTMLElement;
const more = (c: Element) =>
  c.querySelector<HTMLButtonElement>('button[aria-label="その他"]') as HTMLButtonElement;
// 確かめはアプリのシート (role="alertdialog")
const ask = () => document.querySelector('[role="alertdialog"]') as HTMLElement;

test("AC-1: 「その他」を押すまで「通報する」「この人をミュート」は出ない", async () => {
  const el = await render();
  await tab(el, "みんなの夢");
  const c = card(el, "p2");
  expect(button(c, "通報する")).toBeUndefined();
  expect(more(c).getAttribute("aria-expanded")).toBe("false");
  await click(more(c));
  expect(more(c).getAttribute("aria-expanded")).toBe("true");
  expect(button(c, "通報する")).toBeDefined();
  expect(button(c, "この人をミュート")).toBeDefined();
});

test("AC-2: 通報は確かめてから送り、その夢を自分の流れから消す", async () => {
  const el = await render();
  await tab(el, "みんなの夢");
  await click(more(card(el, "p2")));
  await click(button(card(el, "p2"), "通報する"));
  await click(button(ask(), "通報する"));
  expect(w.calls).toContain("POST dreams/p2/report");
  expect(card(el, "p2")).toBeNull();
  expect(card(el, "p1")).not.toBeNull();
});

test("AC-3: ミュートは確かめてから送り、流れを読み直す", async () => {
  let muted = false;
  w.routes.feed = () => [200, { dreams: muted ? [FEED[0]] : FEED }];
  w.routes["dreams/p2/mute"] = () => {
    muted = true;
    return [200, { ok: true }];
  };
  const el = await render();
  await tab(el, "みんなの夢");
  await click(more(card(el, "p2")));
  await click(button(card(el, "p2"), "この人をミュート"));
  await click(button(ask(), "ミュートする"));
  expect(w.calls).toContain("POST dreams/p2/mute");
  expect(w.calls.filter((c) => c === "GET feed").length).toBe(2);
  expect(card(el, "p2")).toBeNull();
});

test("AC-4: 確かめで止めれば何も送らない", async () => {
  const el = await render();
  await tab(el, "みんなの夢");
  await click(more(card(el, "p2")));
  await click(button(card(el, "p2"), "通報する"));
  await click(button(ask(), "やめる"));
  await click(button(card(el, "p2"), "この人をミュート"));
  await click(button(ask(), "やめる"));
  expect(w.calls.filter((c) => c.startsWith("POST"))).toEqual([]);
});
