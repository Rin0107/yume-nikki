// 公開の夢に出す、自動で付くランダムなユーザー名 (形容のことば + 名詞)。本名や ID は出さない。

export const ADJECTIVES = [
  "ねむい",
  "青い",
  "しずかな",
  "ふしぎな",
  "夜ふかしの",
  "まよなかの",
  "ちいさな",
  "とおくの",
  "やさしい",
  "まるい",
  "ゆれる",
  "ひかる",
  "ねぼけた",
  "うたう",
  "あおい",
  "しろい",
  "あまい",
  "ふかい",
  "あたらしい",
  "なつかしい",
  "ふわふわの",
  "きらきらの",
  "おだやかな",
  "ゆめみる",
] as const;

export const NOUNS = [
  "アザラシ",
  "クジラ",
  "まくら",
  "ペンギン",
  "ふくろう",
  "ひつじ",
  "くらげ",
  "ねこ",
  "うさぎ",
  "カメ",
  "ほたる",
  "つき",
  "ほし",
  "くも",
  "きつね",
  "たぬき",
  "こうもり",
  "ラッコ",
  "ハリネズミ",
  "カワウソ",
  "こぐま",
  "イルカ",
  "すずめ",
  "ことり",
] as const;

/** 形容のことばと名詞を 1 語ずつ、暗号の乱数で選んでつなぐ (20 文字以下)。 */
export function randomHandle(): string {
  const r = crypto.getRandomValues(new Uint32Array(2));
  const a = ADJECTIVES[(r[0] as number) % ADJECTIVES.length] as string;
  const n = NOUNS[(r[1] as number) % NOUNS.length] as string;
  return a + n;
}
