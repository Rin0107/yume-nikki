// @vitest-environment happy-dom
// 計画 v0.11 の受け入れテスト (wk が sha256 で固定する。変えない)
// idea.md のわくわくポイント「同じような夢を見ている人がいると分かるのが楽しい」。スタンプを押したあと、数が増えるだけで手応えが薄い。
// 押して色が付いたとき、そのカードのスタンプの列の右に、ほかに押した人の数を一言だけ出す (.echo、role=status)。
// ほかに N 人いれば「あなたのほかに N 人」、いなければ「あなたが最初」。取り消したら消す。見本の夢も同じ。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ register: vi.fn(), login: vi.fn() }));
vi.mock("../../../src/passkey", () => pk);

import { button, click, render, setup, tab, teardown, type World } from "./app-harness";
import { prop } from "./v0.7-css";

let w: World;
beforeEach(() => {
  w = setup();
});
afterEach(teardown);

const card = (el: Element, id: string) => el.querySelector(`article[data-dream="${id}"]`) as HTMLElement;
const echo = (c: Element) => c.querySelector('.echo[role="status"]')?.textContent?.trim();

test("AC-1: 4 人が押した「見たことある」を押すと「あなたのほかに 4 人」", async () => {
  const el = await render();
  await tab(el, "みんなの夢");
  expect(echo(card(el, "p1"))).toBeUndefined();
  await click(button(card(el, "p1"), "スタンプ"));
  await click(button(card(el, "p1").querySelector(".shelf") as Element, "見たことある"));
  expect(echo(card(el, "p1"))).toBe("あなたのほかに 4 人");
});

test("AC-2: 誰も押していないスタンプなら「あなたが最初」", async () => {
  const el = await render();
  await tab(el, "みんなの夢");
  await click(button(card(el, "p2"), "スタンプ"));
  await click(button(card(el, "p2").querySelector(".shelf") as Element, "こわい"));
  expect(echo(card(el, "p2"))).toBe("あなたが最初");
});

test("AC-3: 取り消すと一言は消える", async () => {
  w.routes["dreams/p2/stamps"] = (() => {
    let on = false;
    return () => {
      on = !on;
      return [200, { ok: true, on }];
    };
  })();
  const el = await render();
  await tab(el, "みんなの夢");
  await click(button(card(el, "p2"), "スタンプ"));
  await click(button(card(el, "p2").querySelector(".shelf") as Element, "こわい"));
  await click(card(el, "p2").querySelector('.stamps [data-stamp="scary"]'));
  expect(echo(card(el, "p2"))).toBeUndefined();
});

test("AC-4: 見本の夢でも出る", async () => {
  w.routes.feed = () => [200, { dreams: [] }];
  const el = await render();
  await tab(el, "みんなの夢");
  const s = el.querySelector("article[data-sample]") as HTMLElement;
  await click(button(s, "スタンプ"));
  await click(button(s.querySelector(".shelf") as Element, "いいな"));
  expect(echo(s)).toMatch(/^(あなたのほかに \d+ 人|あなたが最初)$/);
});

test("AC-5: .echo は --sub の小さな字 (--fs-xs)", () => {
  expect(prop(".echo", "color")).toBe("var(--sub)");
  expect(prop(".echo", "font-size")).toBe("var(--fs-xs)");
});
