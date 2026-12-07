// 公開の夢が少ないときに、本物の下に並べる「見本」の夢。アプリが用意した文で、サーバーには何も送らない。
// 本物と見分けられるよう、id は sample- で始め、ユーザー名はどれも「夢日記」にする。
import type { PublicDream } from "./client";

const sample = (n: number, body: string, stamps: Record<string, number>): PublicDream => ({
  id: `sample-${n}`,
  body,
  dreamtOn: "2026-11-26",
  handle: "夢日記",
  createdAt: 0,
  stamps,
  mine: [],
});

export const SAMPLE_DREAMS: readonly PublicDream[] = [
  sample(1, "空を泳いでいたら、雲がわたあめの味だった", { seen: 0, scary: 0, odd: 2, nice: 5 }),
  sample(2, "エレベーターが横に動いて、知らない駅に着いた", { seen: 1, scary: 0, odd: 4, nice: 0 }),
  sample(3, "試験の日なのに教室が見つからない", { seen: 6, scary: 2, odd: 0, nice: 0 }),
  sample(4, "歯が全部抜ける夢。また", { seen: 3, scary: 4, odd: 0, nice: 0 }),
  sample(5, "海の上の学校。先生が猫だった", { seen: 0, scary: 0, odd: 0, nice: 0 }),
  sample(6, "階段が下りても下りても終わらない", { seen: 0, scary: 0, odd: 0, nice: 0 }),
];
