// @vitest-environment happy-dom
// 計画 v0.1 の受け入れテスト (wk が sha256 で固定する。変えない)
// 体験の核 1: 起き抜けに最短で残せる (開いてすぐ入力欄。断片の一言で保存できる)。下のタブは 書く・日記・みんなの夢。
// 持ち主: ボタンの言葉は押した結果が分かるもの (公開範囲に合わせて「日記に残す」/「残して公開する」)。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../../src/google", () => pk);

import { button, buttons, click, render, setup, teardown, type, type World } from "./app-harness";

let w: World;
beforeEach(() => {
  w = setup();
});
afterEach(teardown);

const writeScreen = (el: Element) => el.querySelector('section[aria-label="書く"]') as HTMLElement;
const area = (el: Element) => writeScreen(el).querySelector<HTMLTextAreaElement>('textarea[aria-label="夢"]');
const scope = (el: Element) =>
  writeScreen(el).querySelector('[role="group"][aria-label="公開範囲"]') as Element;

test("AC-1: 開くと 書く の画面で、夢の入力欄にフォーカスがある。下のタブは 3 つ", async () => {
  const el = await render();
  const nav = el.querySelector('nav[aria-label="画面"]') as Element;
  expect(buttons(nav).map((b) => b.textContent?.trim())).toEqual(["書く", "日記", "みんなの夢"]);
  expect(button(nav, "書く")?.getAttribute("aria-current")).toBe("page");
  expect(writeScreen(el)).not.toBeNull();
  expect(document.activeElement).toBe(area(el));
  expect(writeScreen(el).textContent).toContain("どんな夢を見ていましたか");
  expect(area(el)?.placeholder).toBe("覚えているところだけで大丈夫");
});

test("AC-2: 既定は「自分だけ」でボタンは「日記に残す」。「みんなに公開」を押すと「残して公開する」", async () => {
  const el = await render();
  expect(button(scope(el), "自分だけ")?.getAttribute("aria-pressed")).toBe("true");
  expect(button(scope(el), "みんなに公開")?.getAttribute("aria-pressed")).toBe("false");
  expect(button(writeScreen(el), "日記に残す")).toBeDefined();
  await click(button(scope(el), "みんなに公開"));
  expect(button(scope(el), "みんなに公開")?.getAttribute("aria-pressed")).toBe("true");
  expect(button(writeScreen(el), "日記に残す")).toBeUndefined();
  expect(button(writeScreen(el), "残して公開する")).toBeDefined();
});

test("AC-3: 一言入れて「日記に残す」を押すと、今日の日付で送り、入力欄が空になる", async () => {
  const el = await render();
  await type(area(el), "なんか駅で走ってた");
  await click(button(writeScreen(el), "日記に残す"));
  expect(w.calls).toContain(
    'POST dreams {"body":"なんか駅で走ってた","dreamtOn":"2026-11-26","isPublic":false}',
  );
  expect(area(el)?.value).toBe("");
  expect(writeScreen(el).querySelector('[role="status"]')?.textContent).toBe("日記に残しました");
});

test("AC-4: 空のままでは送らない。個人が分かることがあれば送らずに知らせる", async () => {
  const el = await render();
  await click(button(writeScreen(el), "日記に残す"));
  expect(w.calls.filter((c) => c.startsWith("POST dreams"))).toEqual([]);
  await type(area(el), "電話は 090-1234-5678");
  await click(button(writeScreen(el), "日記に残す"));
  expect(w.calls.filter((c) => c.startsWith("POST dreams"))).toEqual([]);
  expect(el.querySelector('[role="alert"]')?.textContent).toBe("個人が分かること (電話番号) は書けません");
  expect(area(el)?.value).toBe("電話は 090-1234-5678");
});

test("AC-5: サーバーが断ったら、その文を出して入力を残す。服の画面 (クローゼット) はもうない", async () => {
  w.routes.dreams = (m) => (m === "POST" ? [429, { error: "少し時間をおいてから" }] : [200, { dreams: [] }]);
  const el = await render();
  await type(area(el), "海の上の学校");
  await click(button(writeScreen(el), "日記に残す"));
  expect(el.querySelector('[role="alert"]')?.textContent).toBe("少し時間をおいてから");
  expect(area(el)?.value).toBe("海の上の学校");
  expect(el.textContent).not.toContain("クローゼット");
  expect(w.calls.some((c) => c.includes("clothes") || c.includes("outfits"))).toBe(false);
});
