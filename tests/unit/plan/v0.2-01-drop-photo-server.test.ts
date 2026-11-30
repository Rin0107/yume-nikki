// 計画 v0.2 の受け入れテスト (wk が sha256 で固定する。変えない)
// [security] 評価 (2026-11-29): 雛形の服・コーデの写真を受けて保存する API が本番で生きている。守りは「夢は文字だけ」。
// 夢の機能を待たずに、サーバーから服・コーデ・写真を表ごと片付ける (持つものを最小に)。
import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { ROUTES } from "../../../src/worker/api";
import { fakeEnv } from "../fake-d1";

test("AC-1: 服・コーデ・写真の API はもうない。夢・プロフィール・書き出しの API は残る", () => {
  const keys = [...ROUTES.keys()];
  expect(keys.filter((k) => /clothes|outfits|photo/.test(k))).toEqual([]);
  for (const k of ["GET dreams", "POST dreams", "GET profile", "POST agree", "GET export"])
    expect(keys, k).toContain(k);
});

test("AC-2: 服とコーデの表は migrations/0003_drop_clothes.sql で消える", () => {
  const { d1 } = fakeEnv();
  const tables = (d1.rows("SELECT name FROM sqlite_master WHERE type = 'table'") as { name: string }[]).map(
    (t) => t.name,
  );
  for (const t of ["clothes", "outfits", "outfit_items"]) expect(tables, t).not.toContain(t);
  for (const t of ["users", "passkeys", "logins", "dreams", "profiles"]) expect(tables, t).toContain(t);
  expect(existsSync("migrations/0003_drop_clothes.sql")).toBe(true);
});

test("AC-3: 写真の検査 (src/worker/photo.ts) はもうない。db.ts と api.ts に服・コーデ・写真の言葉がない", () => {
  expect(existsSync("src/worker/photo.ts")).toBe(false);
  expect(readFileSync("src/worker/db.ts", "utf8")).not.toMatch(/clothes|outfit|photo/i);
  expect(readFileSync("src/worker/api.ts", "utf8")).not.toMatch(/clothes|outfit|photo|exportClothes/i);
});

test("AC-4: DATA.md に服・コーデ・写真の行が残っていない", () => {
  const data = readFileSync("DATA.md", "utf8");
  for (const word of ["`clothes`", "`outfits`", "`outfit_items`", "写真"])
    expect(data, word).not.toContain(word);
});
