// 計画 v0.11 の受け入れテスト (wk が sha256 で固定する。変えない)
// 評価 9 [design]: サーバーの断りの文がそのまま出て、端末の文と語調がそろわない (ユーザー名では「…は書けない」、夢では「…は書けません」)。
// design-system.md の文言は「です・ます」。サーバーの答えはそのまま (API の形は変えない) にして、
// 端末 (src/client.ts の call) が画面に出す前に、決まった断りの文を「です・ます」に直す (polite)。
import { afterEach, expect, test, vi } from "vitest";
import { api, ApiError, polite } from "../../../src/client";

afterEach(() => vi.unstubAllGlobals());

test("AC-1: polite は決まった断りの文を です・ます に直す", () => {
  expect(polite("個人が分かること (電話番号) は書けない")).toBe("個人が分かること (電話番号) は書けません");
  expect(polite("その名前はもう使われている")).toBe("その名前はもう使われています");
  expect(polite("少し時間をおいてから")).toBe("少し時間をおいてから、もう一度どうぞ");
  expect(polite("見つからない")).toBe("見つかりません");
  expect(polite("規約に同意していない")).toBe("規約への同意が必要です");
});

test("AC-2: 知らない文はそのまま", () => {
  expect(polite("だめ")).toBe("だめ");
});

test("AC-3: call の ApiError の message は polite を通した文で、status はそのまま", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify({ error: "その名前はもう使われている" }), { status: 409 })),
  );
  const e = await api.setHandle("青いまくら").catch((x: unknown) => x);
  expect(e).toBeInstanceOf(ApiError);
  expect((e as ApiError).status).toBe(409);
  expect((e as ApiError).message).toBe("その名前はもう使われています");
});
