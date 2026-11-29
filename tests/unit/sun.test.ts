import { expect, test } from "vitest";
import { REGIONS, regionById } from "../../src/regions";
import { sky, sunTimes } from "../../src/sun";

test("AC-54-1: 地域の ID は全部ちがい、どれも regionById で引ける", () => {
  expect(new Set(REGIONS.map((r) => r.id)).size).toBe(REGIONS.length);
  for (const r of REGIONS) expect(regionById(r.id)).toBe(r);
  expect(regionById("").id).toBe("tokyo");
});

test("AC-54-2: どの地域でも 1 年を通して日の出は日の入りより前 (12 時間前後)", () => {
  for (const r of REGIONS) {
    for (let m = 1; m <= 12; m++) {
      const { rise, set } = sunTimes(`2026-${String(m).padStart(2, "0")}-15`, r.lat, r.lon);
      expect(rise).toBeLessThan(set);
      const hours = (set - rise) / 3_600_000;
      expect(hours).toBeGreaterThan(9);
      expect(hours).toBeLessThan(16);
    }
  }
});

test("AC-54-3: 日の出ちょうどは dawn、日の入りちょうどは night", () => {
  const tokyo = regionById("tokyo");
  const { rise, set } = sunTimes("2026-11-26", tokyo.lat, tokyo.lon);
  expect(sky(rise, tokyo)).toBe("dawn");
  expect(sky(rise - 1, tokyo)).toBe("night");
  expect(sky(set - 1, tokyo)).toBe("dawn");
  expect(sky(set, tokyo)).toBe("night");
});
