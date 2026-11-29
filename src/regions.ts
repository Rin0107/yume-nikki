// 地域の一覧。代表の緯度・経度は日の出の計算のために端末の中だけで使い、サーバーには送らない。

export interface Region {
  id: string;
  name: string;
  lat: number;
  lon: number;
}

export const REGIONS: readonly Region[] = [
  { id: "sapporo", name: "札幌", lat: 43.06, lon: 141.35 },
  { id: "sendai", name: "仙台", lat: 38.27, lon: 140.87 },
  { id: "tokyo", name: "東京", lat: 35.69, lon: 139.69 },
  { id: "nagoya", name: "名古屋", lat: 35.18, lon: 136.91 },
  { id: "osaka", name: "大阪", lat: 34.69, lon: 135.5 },
  { id: "hiroshima", name: "広島", lat: 34.39, lon: 132.46 },
  { id: "fukuoka", name: "福岡", lat: 33.59, lon: 130.4 },
  { id: "naha", name: "那覇", lat: 26.21, lon: 127.68 },
];

const TOKYO = REGIONS[2] as Region;

/** ID から地域を探す。見つからなければ東京 */
export function regionById(id: string): Region {
  return REGIONS.find((r) => r.id === id) ?? TOKYO;
}
