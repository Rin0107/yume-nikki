// 「何分前」の文字。計算だけで、DOM・保存・通信は使わない。
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/** at (epoch ミリ秒) が now からどれだけ前か。60 秒未満 (未来も) は「たった今」。どれも切り捨て */
export function relativeTime(at: number, now: number): string {
  const diff = now - at;
  if (diff < MIN) return "たった今";
  if (diff < HOUR) return `${Math.floor(diff / MIN)}分前`;
  if (diff < DAY) return `${Math.floor(diff / HOUR)}時間前`;
  return `${Math.floor(diff / DAY)}日前`;
}
