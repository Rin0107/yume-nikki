// 夢の文に、個人が分かるもの (電話番号・メール・URL・SNS の ID・住所らしいもの) がないかを調べる。
// 端末 (src/App.tsx) とサーバー (src/worker/api.ts) の両方が、送る前・受けた時にこの同じ関数を使う。
export type PiiKind = "電話番号" | "メールアドレス" | "URL" | "SNS の ID" | "住所";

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

export function findPersonalInfo(text: string): PiiKind | null {
  // 全角を半角にそろえてから調べる (０９０→090、＠→@、ＩＤ→ID)
  const s = text.normalize("NFKC");
  if (MAIL.test(s)) return "メールアドレス";
  if (URL_LIKE.test(s)) return "URL";
  if ((s.match(PHONE_CANDIDATE) ?? []).some(isPhone)) return "電話番号";
  if (SNS.some((r) => r.test(s))) return "SNS の ID";
  if (ADDRESS.some((r) => r.test(s))) return "住所";
  return null;
}
