// 計画 v0.1 の受け入れテスト (wk が sha256 で固定する。変えない)
// 持ち主: 基本は夜の色、日の出のあとは夜明けの色。日の出の時刻は端末の中で計算し、位置はサーバーに送らない。
// src/sun.ts (計算だけの関数) と src/regions.ts (地域の一覧。代表の緯度・経度は端末の中だけで使う)。
import { expect, test } from "vitest";
import { REGIONS, regionById } from "../../../src/regions";
import { sky, sunTimes } from "../../../src/sun";

/** 日本時間の y-m-d h:mm を epoch ミリ秒に */
const jst = (y: number, m: number, d: number, h: number, min: number) => Date.UTC(y, m - 1, d, h - 9, min);
const near = (got: number, want: number) => expect(Math.abs(got - want) / 60_000).toBeLessThanOrEqual(5);

test("AC-1: 地域は 8 つ (札幌・仙台・東京・名古屋・大阪・広島・福岡・那覇)。知らない ID は東京", () => {
  expect(REGIONS.map((r) => r.name)).toEqual([
    "札幌",
    "仙台",
    "東京",
    "名古屋",
    "大阪",
    "広島",
    "福岡",
    "那覇",
  ]);
  expect(regionById("osaka").name).toBe("大阪");
  expect(regionById("nope").id).toBe("tokyo");
});

test("AC-2: sunTimes は日の出と日の入りの時刻 (±5 分)", () => {
  const tokyo = sunTimes("2026-11-26", 35.69, 139.69);
  near(tokyo.rise, jst(2026, 11, 26, 6, 29));
  near(tokyo.set, jst(2026, 11, 26, 16, 29));
  const sapporo = sunTimes("2026-06-21", 43.06, 141.35);
  near(sapporo.rise, jst(2026, 6, 21, 3, 55));
  near(sapporo.set, jst(2026, 6, 21, 19, 17));
  const naha = sunTimes("2026-12-22", 26.21, 127.68);
  near(naha.rise, jst(2026, 12, 22, 7, 13));
  near(naha.set, jst(2026, 12, 22, 17, 42));
});

test("AC-3: sky は日の出から日の入りまで dawn、それ以外は night (日付は日本時間)", () => {
  const tokyo = regionById("tokyo");
  expect(sky(jst(2026, 11, 26, 4, 58), tokyo)).toBe("night");
  expect(sky(jst(2026, 11, 26, 6, 42), tokyo)).toBe("dawn");
  expect(sky(jst(2026, 11, 26, 12, 0), tokyo)).toBe("dawn");
  expect(sky(jst(2026, 11, 26, 17, 30), tokyo)).toBe("night");
  expect(sky(jst(2026, 11, 26, 23, 48), tokyo)).toBe("night");
  expect(sky(jst(2026, 11, 27, 0, 30), tokyo)).toBe("night");
  expect(sky(jst(2026, 6, 21, 4, 30), regionById("sapporo"))).toBe("dawn");
  expect(sky(jst(2026, 6, 21, 4, 30), regionById("naha"))).toBe("night");
});
