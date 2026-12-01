// 計画 v0.7 の受け入れテストが使う、src/style.css を読む道具 (wk が sha256 で固定する。変えない)
// セレクタ (カンマで区切った 1 つ) がそのまま書かれた規則の宣言を集める。@media の中も読む。
import { readFileSync } from "node:fs";

const raw = () => readFileSync("src/style.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/\s*([>+~,()])\s*/g, "$1")
    .trim();

/** そのセレクタの規則の宣言を全部 (小文字・空白を詰めて) つないだもの。なければ "" */
export function decls(selector: string): string {
  const want = norm(selector);
  const out: string[] = [];
  for (const m of raw().matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const sels = (m[1] ?? "").split(",").map(norm);
    if (sels.includes(want)) out.push(m[2] ?? "");
  }
  return out.join(";").toLowerCase().replace(/\s+/g, " ");
}

/** そのセレクタの規則で、最後に書かれた prop の値 (空白を詰めたもの)。なければ undefined */
export function prop(selector: string, name: string): string | undefined {
  let v: string | undefined;
  for (const d of decls(selector).split(";")) {
    const i = d.indexOf(":");
    if (i < 0) continue;
    if (d.slice(0, i).trim() === name)
      v = d
        .slice(i + 1)
        .trim()
        .replace(/\s+/g, " ");
  }
  return v;
}
