// 日の出と日の入りの計算 (NOAA の簡易式)。計算だけで、DOM・保存・通信は使わない。
import type { Region } from "./regions";

const RAD = Math.PI / 180;
const DAY_MS = 86_400_000;
const JST_MS = 9 * 3_600_000;

/** day (YYYY-MM-DD、UTC の日付として扱う) の日の出と日の入りの時刻 (epoch ミリ秒) */
export function sunTimes(day: string, lat: number, lon: number): { rise: number; set: number } {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  const base = Date.UTC(y, m - 1, d);
  const doy = (base - Date.UTC(y, 0, 1)) / DAY_MS + 1;
  const g = ((2 * Math.PI) / 365) * (doy - 1);
  const eq =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(g) -
      0.032077 * Math.sin(g) -
      0.014615 * Math.cos(2 * g) -
      0.040849 * Math.sin(2 * g));
  const decl =
    0.006918 -
    0.399912 * Math.cos(g) +
    0.070257 * Math.sin(g) -
    0.006758 * Math.cos(2 * g) +
    0.000907 * Math.sin(2 * g) -
    0.002697 * Math.cos(3 * g) +
    0.00148 * Math.sin(3 * g);
  const phi = lat * RAD;
  const ha =
    Math.acos(Math.cos(90.833 * RAD) / (Math.cos(phi) * Math.cos(decl)) - Math.tan(phi) * Math.tan(decl)) /
    RAD;
  const rise = 720 - 4 * (lon + ha) - eq;
  const set = 720 - 4 * (lon - ha) - eq;
  return { rise: base + rise * 60_000, set: base + set * 60_000 };
}

/** now のときの空。日本時間の日付で日の出から日の入りまでは "dawn"、それ以外は "night" */
export function sky(now: number, region: Region): "night" | "dawn" {
  const j = new Date(now + JST_MS);
  const day = `${j.getUTCFullYear()}-${String(j.getUTCMonth() + 1).padStart(2, "0")}-${String(j.getUTCDate()).padStart(2, "0")}`;
  const { rise, set } = sunTimes(day, region.lat, region.lon);
  return rise <= now && now < set ? "dawn" : "night";
}
