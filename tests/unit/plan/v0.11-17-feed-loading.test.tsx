// @vitest-environment happy-dom
// 計画 v0.11 の受け入れテスト (wk が sha256 で固定する。変えない)
// みんなの夢を開いたとき、読み込むあいだ「読み込み中」の字だけが出て、画面の形が変わる (design-system.md の状態: 画面の形は変えない)。
// 読み込み中は、夢のカードの形の空の札 (.item.ghost、aria-hidden) を 3 枚並べ、読み上げ用に「読み込み中」(role=status) を残す。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ register: vi.fn(), login: vi.fn() }));
vi.mock("../../../src/passkey", () => pk);

import { render, setup, settle, tab, teardown } from "./app-harness";
import { prop } from "./v0.7-css";

beforeEach(() => {
  setup();
});
afterEach(teardown);

const feed = (el: Element) => el.querySelector('section[aria-label="みんなの夢"]') as HTMLElement;

test("AC-1: 読み込み中は .item.ghost が 3 枚 (aria-hidden) と、role=status の「読み込み中」", async () => {
  const el = await render();
  const fetch0 = globalThis.fetch;
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init?: RequestInit) =>
      String(url).includes("/api/feed") ? new Promise<Response>(() => {}) : fetch0(url, init),
    ),
  );
  await tab(el, "みんなの夢");
  const ghosts = [...feed(el).querySelectorAll(".item.ghost")];
  expect(ghosts.length).toBe(3);
  for (const g of ghosts) expect(g.getAttribute("aria-hidden")).toBe("true");
  expect(feed(el).querySelector('[role="status"]')?.textContent).toContain("読み込み中");
});

test("AC-2: 読み終えたら .item.ghost は消える", async () => {
  const el = await render();
  await tab(el, "みんなの夢");
  await settle();
  expect(feed(el).querySelectorAll(".item.ghost").length).toBe(0);
});

test("AC-3: .item.ghost は高さ 5rem の空の札で、--card の地", () => {
  expect(prop(".item.ghost", "min-height")).toBe("5rem");
  expect(prop(".item.ghost", "background")).toBe("var(--card)");
});
