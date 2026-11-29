import { expect, test } from "vitest";
import { findPersonalInfo } from "../../src/pii";

test("9 桁の番号は電話番号にしない", () => {
  expect(findPersonalInfo("03-1234-567")).toBeNull();
});

test("区切りのない郵便番号は住所", () => {
  expect(findPersonalInfo("〒1600023")).toBe("住所");
});
