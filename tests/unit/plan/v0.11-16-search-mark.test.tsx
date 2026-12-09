// @vitest-environment happy-dom
// 計画 v0.11 の受け入れテスト (wk が sha256 で固定する。変えない)
// 体験の核 2「キーワードで探せる」: 探した言葉がカードのどこにあるか分からない。
// 日記で探しているとき、本文の中の一致したところを <mark> で囲む (文字列を分けて描く。生の HTML は使わない)。
// mark は地を塗らず --acc の字 (案 D の強調の色)。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ register: vi.fn(), login: vi.fn() }));
vi.mock("../../../src/passkey", () => pk);

import { render, setup, tab, teardown, type, type World } from "./app-harness";
import { prop } from "./v0.7-css";

let w: World;
beforeEach(() => {
  w = setup();
});
afterEach(teardown);

const diary = (el: Element) => el.querySelector('section[aria-label="日記"]') as HTMLElement;

test("AC-1: 「学校」で探すと、本文の「学校」だけが mark で囲まれ、文はそのまま読める", async () => {
  const el = await render();
  await tab(el, "日記");
  await type(diary(el).querySelector('input[aria-label="探す"]'), "学校");
  const body = diary(el).querySelector('[data-dream="d1"] .body') as HTMLElement;
  expect([...body.querySelectorAll("mark")].map((m) => m.textContent)).toEqual(["学校"]);
  expect(body.textContent).toBe("海の上の学校。先生が猫だった");
});

test("AC-2: 同じ言葉が 2 回あれば 2 つとも囲む", async () => {
  w.routes.dreams = () => [
    200,
    {
      dreams: [
        {
          id: "z",
          body: "猫と猫が話していた",
          dreamtOn: "2026-11-26",
          isPublic: false,
          createdAt: 1,
          updatedAt: 1,
        },
      ],
    },
  ];
  const el = await render();
  await tab(el, "日記");
  await type(diary(el).querySelector('input[aria-label="探す"]'), "猫");
  expect(diary(el).querySelectorAll('[data-dream="z"] .body mark').length).toBe(2);
});

test("AC-3: 探していないときは mark がない。本文に < があっても文字のまま", async () => {
  w.routes.dreams = () => [
    200,
    {
      dreams: [
        {
          id: "h",
          body: "<b>太字</b>の夢",
          dreamtOn: "2026-11-26",
          isPublic: false,
          createdAt: 1,
          updatedAt: 1,
        },
      ],
    },
  ];
  const el = await render();
  await tab(el, "日記");
  expect(diary(el).querySelector("mark")).toBeNull();
  await type(diary(el).querySelector('input[aria-label="探す"]'), "太字");
  const body = diary(el).querySelector('[data-dream="h"] .body') as HTMLElement;
  expect(body.querySelector("b")).toBeNull();
  expect(body.textContent).toBe("<b>太字</b>の夢");
});

test("AC-4: mark は地なし・--acc の字", () => {
  expect(prop(".item mark", "background")).toBe("none");
  expect(prop(".item mark", "color")).toBe("var(--acc)");
});
