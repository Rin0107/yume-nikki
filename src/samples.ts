// 公開の夢が少ないときに、本物の下に並べる「見本」の夢。アプリが用意した文で、サーバーには何も送らない。
// 本物と見分けられるよう、id は sample- で始め、画面には「見本」の印を付ける。
import type { PublicDream } from "./client";

const sample = (n: number, handle: string, body: string, stamps: Record<string, number>): PublicDream => ({
  id: `sample-${n}`,
  body,
  dreamtOn: "2026-11-26",
  handle,
  createdAt: 0,
  stamps,
  mine: [],
});

export const SAMPLE_DREAMS: readonly PublicDream[] = [
  sample(1, "ねむいアザラシ", "空を泳いでいたら、雲がわたあめの味だった", {
    seen: 0,
    scary: 0,
    odd: 2,
    nice: 5,
  }),
  sample(2, "3時のクジラ", "エレベーターが横に動いて、知らない駅に着いた", {
    seen: 1,
    scary: 0,
    odd: 4,
    nice: 0,
  }),
  sample(3, "青いまくら", "試験の日なのに教室が見つからない", {
    seen: 6,
    scary: 2,
    odd: 0,
    nice: 0,
  }),
  sample(4, "月の金魚", "歯が全部抜ける夢。また", { seen: 3, scary: 4, odd: 0, nice: 0 }),
  sample(5, "ひるねの羊", "海の上の学校。先生が猫だった", { seen: 0, scary: 0, odd: 0, nice: 0 }),
  sample(6, "夜ふかしペンギン", "階段が下りても下りても終わらない", {
    seen: 0,
    scary: 0,
    odd: 0,
    nice: 0,
  }),
  sample(7, "しずかなフクロウ", "水の中で息ができて、魚と話していた", {
    seen: 0,
    scary: 0,
    odd: 3,
    nice: 4,
  }),
  sample(8, "ゆめみるカメ", "実家の階段が一段多かった", { seen: 1, scary: 3, odd: 2, nice: 0 }),
  sample(9, "とおくの灯台", "空に島が浮かんでいて、ロープで渡った", {
    seen: 0,
    scary: 1,
    odd: 1,
    nice: 6,
  }),
  sample(10, "ねぐせの猫", "ずっと前の友だちとバスに乗っていた", {
    seen: 2,
    scary: 0,
    odd: 0,
    nice: 3,
  }),
  sample(11, "あさやけ雲", "遅刻しそうなのに靴が片方しかない", {
    seen: 5,
    scary: 1,
    odd: 1,
    nice: 0,
  }),
  sample(12, "まどべの鳥", "雪の中を裸足で歩いても冷たくなかった", {
    seen: 0,
    scary: 0,
    odd: 1,
    nice: 2,
  }),
];

/** 見本の並びを端末の日付でずらす。同じ日のうちは同じ順 (Math.random は使わない) */
export function samplesFor(now: Date): PublicDream[] {
  const day = Math.floor((now.getTime() - now.getTimezoneOffset() * 60_000) / 86_400_000);
  const k = day % SAMPLE_DREAMS.length;
  return [...SAMPLE_DREAMS.slice(k), ...SAMPLE_DREAMS.slice(0, k)];
}
