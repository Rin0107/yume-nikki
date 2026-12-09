// @vitest-environment happy-dom
// 計画 v0.10 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 8: 見本の夢の「見本」の印が、日記の「公開中」と同じ強調の色 (--acc の枠) で目立ち、作り物に見える。
// 見本の印は .badge.sample にし、控えめな色 (字は --sub、枠は --cardline) にする。日記の「公開中」(.badge) はそのまま。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { readFileSync } from "node:fs";
import { render, setup, tab, teardown, type World } from "./app-harness";
import { prop } from "./v0.7-css";

let w: World;
beforeEach(() => {
  w = setup();
});
afterEach(teardown);

test("AC-1: 見本のカードの印は .badge.sample", async () => {
  w.routes.feed = () => [200, { dreams: [] }];
  const el = await render();
  await tab(el, "みんなの夢");
  const cards = [...el.querySelectorAll<HTMLElement>("article[data-sample]")];
  expect(cards.length).toBeGreaterThan(0);
  for (const c of cards) expect(c.querySelector(".badge")?.classList.contains("sample")).toBe(true);
});

test("AC-2: .badge.sample は字が --sub、枠が --cardline", () => {
  expect(prop(".badge.sample", "color")).toBe("var(--sub)");
  expect(prop(".badge.sample", "border-color")).toBe("var(--cardline)");
});

test("AC-3: 日記の「公開中」は .sample を付けない", async () => {
  const el = await render();
  await tab(el, "日記");
  const badges = [...el.querySelectorAll('section[aria-label="日記"] .badge')];
  expect(badges.length).toBeGreaterThan(0);
  for (const b of badges) expect(b.classList.contains("sample")).toBe(false);
});

test("AC-4: design-system.md の「部品」に .badge.sample を書く", () => {
  expect(readFileSync("docs/design-system.md", "utf8")).toContain("`.badge.sample`");
});
