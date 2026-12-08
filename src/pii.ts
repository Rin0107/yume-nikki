// 夢の文に、個人が分かるもの (電話番号・メール・URL・SNS の ID・住所らしいもの) がないかを調べる。
// 端末 (src/App.tsx) とサーバー (src/worker/api.ts) の両方が、送る前・受けた時にこの同じ関数を使う。
export type PiiKind = "電話番号" | "メールアドレス" | "URL" | "SNS の ID" | "住所";

// 区切りに使うダッシュの仲間 (ハイフン・en/em ダッシュ・水平線・マイナス・長音・半角の長音・小さいハイフンマイナス・全角ハイフンマイナス)
const DASHES = /[‐-―−ーｰ﹣－]/g;

const MAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const URL_LIKE =
  /https?:\/\/|www\.|[A-Za-z0-9-]+\.(?:com|net|org|jp|io|co|me|info|xyz|app|dev|test)(?![A-Za-z])/i;
const PHONE_CANDIDATE = /[+(]?\d[\d\s()-]{7,18}\d/g;
const SNS = [/(^|[^A-Za-z0-9_.])@[A-Za-z0-9_.]{2,30}/, /(?:line|ライン)\s*id/i];
const ADDRESS = [/〒\s*\d{3}-?\d{4}/, /丁目|番地/, /[市区町村][^\s、。]{0,12}\d{1,4}[-−ー]\d{1,4}/];

function isPhone(candidate: string): boolean {
  let d = candidate.replace(/\D/g, "");
  if (candidate.startsWith("+81")) d = "0" + d.slice(2);
  return /^0\d{9,10}$/.test(d);
}

// 見えない書式の字 (ゼロ幅の空白・接合子・語の結合子・BOM・ソフトハイフンなど Unicode の Cf) を消し、前後の空白を落とす
export function visibleText(s: string): string {
  return s.replace(/\p{Cf}/gu, "").trim();
}

export function findPersonalInfo(text: string): PiiKind | null {
  // 先に見えない書式の字 (Cf) を消す (090 と 1234 のあいだのゼロ幅の空白→0901234)。挟んで検査をすり抜けられないように
  // 全角を半角にそろえ、区切りに使うダッシュの仲間と長音を - にそろえてから調べる (０９０ー１２３４→090-1234)
  // 数字と数字のあいだの区切りの記号 (中黒・ドット・波ダッシュ・スラッシュ・下線・読点) も - にそろえる (090・1234→090-1234)
  const s = text
    .replace(/\p{Cf}/gu, "")
    .normalize("NFKC")
    .replace(DASHES, "-")
    .replace(/(?<=\d)\s*[・･.~〜/_,、]\s*(?=\d)/g, "-");
  if (MAIL.test(s)) return "メールアドレス";
  if (URL_LIKE.test(s)) return "URL";
  if ((s.match(PHONE_CANDIDATE) ?? []).some(isPhone)) return "電話番号";
  if (SNS.some((r) => r.test(s))) return "SNS の ID";
  if (ADDRESS.some((r) => r.test(s))) return "住所";
  return null;
}
