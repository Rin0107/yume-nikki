// 計画 v0.2 の受け入れテスト (wk が sha256 で固定する。変えない)
// [security] 評価 (2026-11-29): ログインした後に天気のため api.open-meteo.com へ緯度・経度を送っている (雛形の残り)。
// 画面の側から天気・おすすめ・写真の縮小・服の画面を片付け、外へ通信しない。
import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";

test("AC-1: 天気・おすすめ・写真の縮小のコードとテストはない", () => {
  for (const f of [
    "src/weather.ts",
    "src/recommend.ts",
    "src/shrink.ts",
    "tests/unit/weather.test.ts",
    "tests/unit/recommend.test.ts",
    "tests/unit/shrink.test.ts",
  ])
    expect(existsSync(f), f).toBe(false);
});

test("AC-2: 画面とサーバーを呼ぶ関数に、天気・市・服・コーデ・写真が残っていない", () => {
  expect(readFileSync("src/App.tsx", "utf8")).not.toMatch(
    /open-meteo|weather|clothes|outfit|photo|CITIES|recommend/i,
  );
  expect(readFileSync("src/client.ts", "utf8")).not.toMatch(/open-meteo|clothes|outfit|photo/i);
});

test("AC-3: DATA.md に天気の通信と市の保存が残っていない", () => {
  const data = readFileSync("DATA.md", "utf8");
  for (const word of ["api.open-meteo.com", "yume-nikki:city"]) expect(data, word).not.toContain(word);
});
