// 計画 v0.11 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 9 [design]: はじめの画面と同意の画面 (文字が中央寄せ) から開いた利用規約・ポリシーのシートで、箇条書きまで中央寄せになり読みにくい。
// シートの中は左寄せにする (.sheet の text-align: left)。はじめの画面の中央寄せはそのまま。
import { expect, test } from "vitest";
import { prop } from "./v0.7-css";

test("AC-1: .sheet は text-align: left", () => {
  expect(prop(".sheet", "text-align")).toBe("left");
});

test("AC-2: はじめの画面は中央寄せのまま", () => {
  expect(prop(".welcome", "text-align")).toBe("center");
});
