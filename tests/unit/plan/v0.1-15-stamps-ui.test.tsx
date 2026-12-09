// @vitest-environment happy-dom
// 計画 v0.1 の受け入れテスト (wk が sha256 で固定する。変えない)
// 持ち主: スタンプは絵文字 (GitHub の reaction のイメージ)。夢の下は「絵文字 + 数」の丸で、言葉は説明 (title) と読み上げだけ。
// 「＋」で 4 つの絵文字の棚が開き、押すと +1 で色が付く。もう一度押すと取り消し。まだ誰も押していないスタンプは棚を開くまで出さない。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { click, render, setup, tab, teardown, type World } from "./app-harness";

let w: World;
beforeEach(() => {
  w = setup();
});
afterEach(teardown);

const card = (el: Element, id: string) => el.querySelector(`article[data-dream="${id}"]`) as HTMLElement;
const chips = (c: Element) => [...c.querySelectorAll<HTMLButtonElement>(".stamps button[data-stamp]")];
const plus = (c: Element) =>
  c.querySelector<HTMLButtonElement>('button[aria-label="スタンプ"]') as HTMLButtonElement;
const shelf = (c: Element) => c.querySelector('[role="group"][aria-label="スタンプを選ぶ"]');

test("AC-1: 押されたスタンプだけが「絵文字 数」で出る。言葉は title と aria-label だけ。自分が押したものは aria-pressed", async () => {
  const el = await render();
  await tab(el, "みんなの夢");
  const c = card(el, "p1");
  expect(chips(c).map((b) => b.textContent?.trim())).toEqual(["👀 4", "✨ 12"]);
  expect(chips(c).map((b) => b.title)).toEqual(["見たことある", "いいな"]);
  expect(chips(c).map((b) => b.getAttribute("aria-label"))).toEqual(["見たことある 4", "いいな 12"]);
  expect(chips(c).map((b) => b.getAttribute("aria-pressed"))).toEqual(["false", "true"]);
  expect(c.textContent).not.toContain("見たことある");
  expect(chips(card(el, "p2"))).toEqual([]);
});

test("AC-2: 「＋」で 4 つの絵文字の棚が開く (aria-expanded)。もう一度押すと閉じる", async () => {
  const el = await render();
  await tab(el, "みんなの夢");
  const c = card(el, "p2");
  expect(shelf(c)).toBeNull();
  expect(plus(c).getAttribute("aria-expanded")).toBe("false");
  await click(plus(c));
  expect(plus(c).getAttribute("aria-expanded")).toBe("true");
  const s = shelf(c) as Element;
  expect([...s.querySelectorAll("button")].map((b) => b.textContent?.trim())).toEqual([
    "👀",
    "😨",
    "🌀",
    "✨",
  ]);
  expect([...s.querySelectorAll("button")].map((b) => b.getAttribute("aria-label"))).toEqual([
    "見たことある",
    "こわい",
    "ふしぎ",
    "いいな",
  ]);
  await click(plus(c));
  expect(shelf(c)).toBeNull();
});

test("AC-3: 棚から押すと送って +1、色が付く (aria-pressed=true)。棚は閉じる", async () => {
  const el = await render();
  await tab(el, "みんなの夢");
  const c = card(el, "p2");
  await click(plus(c));
  await click(shelf(c)?.querySelector('button[aria-label="ふしぎ"]'));
  expect(w.calls).toContain('POST dreams/p2/stamps {"kind":"odd"}');
  expect(chips(c).map((b) => [b.textContent?.trim(), b.getAttribute("aria-pressed")])).toEqual([
    ["🌀 1", "true"],
  ]);
  expect(shelf(c)).toBeNull();
});

test("AC-4: 自分が押したスタンプをもう一度押すと取り消し (-1)。0 になったら消える", async () => {
  w.routes["dreams/p1/stamps"] = () => [200, { ok: true, on: false }];
  const el = await render();
  await tab(el, "みんなの夢");
  const c = card(el, "p1");
  await click(chips(c).find((b) => b.title === "いいな"));
  expect(w.calls).toContain('POST dreams/p1/stamps {"kind":"nice"}');
  expect(chips(c).map((b) => [b.textContent?.trim(), b.getAttribute("aria-pressed")])).toEqual([
    ["👀 4", "false"],
    ["✨ 11", "false"],
  ]);
});
