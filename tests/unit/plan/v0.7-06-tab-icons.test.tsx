// @vitest-environment happy-dom
// 計画 v0.7 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 5 [design]: 下のタブに見本の印 (丸い四角) がなく、文字だけ。
// 見本 (ui-mock.html 案 D の .tab): 字の上に 18px の角丸 6px の印。ふだんは --chip、今のタブは --acc。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { render, setup, teardown } from "./app-harness";
import { prop } from "./v0.7-css";

beforeEach(() => {
  setup();
});
afterEach(teardown);

test('AC-1: タブのボタンはどれも、先頭に飾りの印 <i aria-hidden="true"> があり、その後に名前', async () => {
  const el = await render();
  const tabs = [...el.querySelectorAll('nav[aria-label="画面"] button')];
  expect(tabs.length).toBe(3);
  for (const b of tabs) {
    const i = b.firstElementChild;
    expect(i?.tagName).toBe("I");
    expect(i?.getAttribute("aria-hidden")).toBe("true");
    expect(i?.textContent).toBe("");
  }
  expect(tabs.map((b) => b.textContent?.trim())).toEqual(["書く", "日記", "みんなの夢"]);
});

test("AC-2: .tabs i は 18px 角・角丸 6px・地は --chip", () => {
  expect(prop(".tabs i", "width")).toBe("18px");
  expect(prop(".tabs i", "height")).toBe("18px");
  expect(prop(".tabs i", "border-radius")).toBe("6px");
  expect(prop(".tabs i", "background")).toBe("var(--chip)");
});

test('AC-3: 今のタブの印は --acc ([aria-current="page"] i)', () => {
  expect(prop('.tabs [aria-current="page"] i', "background")).toBe("var(--acc)");
});
