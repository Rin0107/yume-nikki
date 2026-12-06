// 計画 v0.9 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 7: 書く画面の日の出と、みんなの夢の「夜/朝」が、選んだ地域ではなく東京で決め打ちされている。
// skyLine に地域を渡せるようにし、画面はアカウントのシートで選んだ地域 (loadRegion) を使う。
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { skyLine } from "../../../src/Write";
import { regionById } from "../../../src/regions";
import { sunTimes } from "../../../src/sun";

const hm = (t: number) => {
  const j = new Date(t + 9 * 3_600_000);
  return `${j.getUTCHours()}:${String(j.getUTCMinutes()).padStart(2, "0")}`;
};

test("AC-1: skyLine は渡した地域の日の出を出す (那覇と札幌で違う)", () => {
  const at = new Date("2026-12-01T20:00:00Z"); // 日本時間 12/2 5:00 (どちらも日の出の前)
  const naha = regionById("naha");
  const sapporo = regionById("sapporo");
  expect(skyLine(at, naha)[1]).toBe(`日の出 ${hm(sunTimes("2026-12-02", naha.lat, naha.lon).rise)}`);
  expect(skyLine(at, sapporo)[1]).toBe(`日の出 ${hm(sunTimes("2026-12-02", sapporo.lat, sapporo.lon).rise)}`);
  expect(skyLine(at, naha)[1]).not.toBe(skyLine(at, sapporo)[1]);
});

test("AC-2: 書く画面とみんなの夢は東京で決め打ちせず、選んだ地域 (loadRegion) を使う", () => {
  for (const f of ["src/Write.tsx", "src/Feed.tsx"]) {
    const src = readFileSync(f, "utf8");
    expect(src, f).not.toMatch(/regionById\(\s*["']tokyo["']\s*\)/);
    expect(src, f).toContain("loadRegion");
  }
});
