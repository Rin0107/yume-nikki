// 計画 v0.11 の受け入れテスト (wk が sha256 で固定する。変えない)
// 夢の文に改行を入れて書いても、日記とみんなの夢のカードでは 1 行につながって出る (white-space が既定のまま)。
// 長い英数字はカードからはみ出す。カードの本文は改行をそのまま出し (pre-wrap)、長い語は折り返す (anywhere)。
import { expect, test } from "vitest";
import { prop } from "./v0.7-css";

test("AC-1: みんなの夢の本文 (.item p) と日記の本文 (.item .body) は pre-wrap・overflow-wrap: anywhere", () => {
  for (const sel of [".item p", ".item .body"]) {
    expect(prop(sel, "white-space"), sel).toBe("pre-wrap");
    expect(prop(sel, "overflow-wrap"), sel).toBe("anywhere");
  }
});
