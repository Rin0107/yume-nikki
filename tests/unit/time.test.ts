import { expect, test } from "vitest";
import { relativeTime } from "../../src/time";

const now = Date.UTC(2026, 10, 26, 7, 0);

test("境界: 59.999 秒は「たった今」、60 秒は「1分前」", () => {
  expect(relativeTime(now, now)).toBe("たった今");
  expect(relativeTime(now - 59_999, now)).toBe("たった今");
  expect(relativeTime(now - 60_000, now)).toBe("1分前");
});

test("境界: 59 分 59 秒は「59分前」、24 時間ちょうどは「1日前」、未来は「たった今」", () => {
  expect(relativeTime(now - 3_599_999, now)).toBe("59分前");
  expect(relativeTime(now - 86_399_999, now)).toBe("23時間前");
  expect(relativeTime(now - 86_400_000, now)).toBe("1日前");
  expect(relativeTime(now - 3 * 86_400_000 - 1, now)).toBe("3日前");
  expect(relativeTime(now + 3_600_000, now)).toBe("たった今");
});
