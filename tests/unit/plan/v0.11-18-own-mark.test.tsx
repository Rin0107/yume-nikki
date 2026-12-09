// @vitest-environment happy-dom
// 計画 v0.11 の受け入れテスト (wk が sha256 で固定する。変えない)
// 体験の核 3: 公開した自分の夢が流れのどこにあるか分かりにくい (名前が出るだけ)。
// 流れの中の自分の夢 (ユーザー名が自分のもの) の名前の行の右に、小さな「自分」の印 (.badge) を出す。ほかの人の夢には出さない。
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ register: vi.fn(), login: vi.fn() }));
vi.mock("../../../src/passkey", () => pk);

import { render, setup, tab, teardown } from "./app-harness";

beforeEach(() => {
  setup();
});
afterEach(teardown);

test("AC-1: 自分の夢 (ねむいアザラシ) の .meta に「自分」の .badge、ほかの人 (青いまくら) にはない", async () => {
  const el = await render();
  await tab(el, "みんなの夢");
  const mine = el.querySelector('article[data-dream="p1"] .meta .badge');
  expect(mine?.textContent?.trim()).toBe("自分");
  expect(el.querySelector('article[data-dream="p2"] .meta .badge')).toBeNull();
});
