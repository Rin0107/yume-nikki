// @vitest-environment happy-dom
// 計画 v0.7 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 5 [design]: 同意の画面が浮いている: 見出しが小さく左上に寄り、規約のリンクが中央に宙に浮く。
// チェックボックスもブラウザの既定のまま。
// 見本にない画面も案 D の部品で: 画面の縦の真ん中にまとめ、見出しは大きな字 (--fs-xl)、
// 並びは 見出し → チェックの行 → 主のボタン → 規約・ポリシーの小さな字の行。チェックは --acc の角丸の四角。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { render, setup, teardown, type World } from "./app-harness";
import { prop } from "./v0.7-css";

let w: World;
beforeEach(() => {
  w = setup();
  w.routes.profile = () => [200, { handle: "ねむいアザラシ", agreedVersion: 0, termsVersion: 1 }];
});
afterEach(teardown);

test("AC-1: 同意の画面は main.agree。並びは img.logo → h1 → label.field → .btn → .links", async () => {
  const el = await render();
  const main = el.querySelector('main[aria-label="同意"]') as HTMLElement;
  expect(main.classList.contains("agree")).toBe(true);
  const kids = [...main.children].filter((c) => c.getAttribute("role") !== "alert");
  expect(kids.map((c) => c.tagName + "." + [...c.classList].join("."))).toEqual([
    "IMG.logo",
    "H1.big",
    "LABEL.field",
    "BUTTON.btn",
    "DIV.links",
  ]);
});

test("AC-2: .agree は画面の高さで縦の真ん中にまとめる", () => {
  expect(prop(".agree", "min-height")).toContain("100dvh");
  expect(prop(".agree", "justify-content")).toBe("center");
});

test("AC-3: 大きな見出しの段 --fs-xl (1.625rem) を :root に足し、.agree h1 に使う", () => {
  expect(prop(":root", "--fs-xl")).toBe("1.625rem");
  expect(prop(".agree h1", "font-size")).toBe("var(--fs-xl)");
});

test("AC-4: チェックはブラウザの既定でなく、--acc の線の角丸の四角。押すと --acc で塗る", () => {
  const box = '.field input[type="checkbox"]';
  expect(prop(box, "appearance")).toBe("none");
  expect(prop(box, "-webkit-appearance")).toBe("none");
  expect(prop(box, "width")).toBe("20px");
  expect(prop(box, "height")).toBe("20px");
  expect(prop(box, "border-radius")).toBe("6px");
  expect(prop(box, "border")).toContain("var(--acc)");
  expect(prop('.field input[type="checkbox"]:checked', "background")).toBe("var(--acc)");
});
