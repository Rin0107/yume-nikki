// 計画 v0.8 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 6: 夜 23:07 (日本時間) に書く画面の上の段が「おはよう · 日の出 6:32」になる。
// 日の入りのあとは「おはよう」を付けず、次の日 (明日) の日の出を出す。
import { expect, test } from "vitest";
import { skyLine } from "../../../src/Write";
import { regionById } from "../../../src/regions";
import { sunTimes } from "../../../src/sun";

const hm = (t: number) => {
  const j = new Date(t + 9 * 3_600_000);
  return `${j.getUTCHours()}:${String(j.getUTCMinutes()).padStart(2, "0")}`;
};
const tokyo = regionById("tokyo");

test("AC-1: 日の入りのあと (23:07) は「おはよう」を付けず、明日の日の出を出す", () => {
  const [, sun] = skyLine(new Date("2026-12-01T14:07:00Z"));
  expect(sun).not.toContain("おはよう");
  expect(sun).toBe(`日の出 ${hm(sunTimes("2026-12-02", tokyo.lat, tokyo.lon).rise)}`);
});

test("AC-2: 日の入りの直後 (18:00) も「おはよう」を付けない", () => {
  const [, sun] = skyLine(new Date("2026-12-01T09:00:00Z"));
  expect(sun).not.toContain("おはよう");
  expect(sun).toMatch(/^日の出 \d{1,2}:\d{2}$/);
});

test("AC-3: 日の出の前 (5:00) は今日の日の出、昼 (10:00) は「おはよう · 日の出」のまま", () => {
  const today = hm(sunTimes("2026-12-01", tokyo.lat, tokyo.lon).rise);
  expect(skyLine(new Date("2026-11-30T20:00:00Z"))[1]).toBe(`日の出 ${today}`);
  expect(skyLine(new Date("2026-12-01T01:00:00Z"))[1]).toBe(`おはよう · 日の出 ${today}`);
});
