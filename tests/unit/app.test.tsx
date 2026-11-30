// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ register: vi.fn(), login: vi.fn() }));
vi.mock("../../src/passkey", () => pk);

import { App, today } from "../../src/App";

type Handler = (method: string, body: unknown) => [number, unknown];
let routes: Record<string, Handler>;
let calls: string[];

beforeEach(() => {
  calls = [];
  routes = {
    me: () => [200, { signedIn: true }],
    profile: () => [200, { handle: "ねむいアザラシ", agreedVersion: 1, termsVersion: 1 }],
    "auth/logout": () => [200, { ok: true }],
    account: () => [200, { ok: true }],
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: { method?: string; body?: string }) => {
      const path = url.replace("/api/", "");
      const m = init?.method ?? "GET";
      calls.push(`${m} ${path}${init?.body ? " " + init.body : ""}`);
      const h = routes[path];
      const [status, body] = h ? h(m, init?.body) : [404, { error: "見つからない" }];
      return new Response(JSON.stringify(body), { status });
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
  localStorage.clear();
  document.body.replaceChildren();
});

async function render(): Promise<HTMLElement> {
  const el = document.createElement("div");
  document.body.appendChild(el);
  await act(async () => createRoot(el).render(<App />));
  await act(async () => {});
  return el;
}

const click = async (el: Element | null | undefined) => {
  await act(async () => (el as HTMLElement).click());
  await act(async () => {});
};
const button = (root: HTMLElement, text: string) =>
  [...root.querySelectorAll("button")].find((b) => b.textContent === text);

test("today は手元の日付 (YYYY-MM-DD)", () => {
  expect(today(new Date(2026, 0, 5))).toBe("2026-01-05");
  expect(today(new Date(2026, 10, 15))).toBe("2026-11-15");
  expect(today()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
});

describe("ログインの前", () => {
  beforeEach(() => {
    routes.me = () => [401, { error: "ログインしていない" }];
  });

  test("見出しと一言のキャッチと、パスキーで始める・ログインのボタン", async () => {
    const el = await render();
    expect(el.querySelector("h1")?.textContent).toBe("夢日記");
    expect(el.querySelector("h1 + p")?.textContent).toBe("起きてすぐの夢の断片を、10 秒で残す");
    expect(button(el, "はじめる")).toBeDefined();
    expect(button(el, "パスキーでログイン")).toBeDefined();
  });

  test("はじめる: 名前を聞かず、アプリの名前でパスキーを作り、入る", async () => {
    pk.register.mockResolvedValue(undefined);
    const el = await render();
    expect(el.querySelector("main input")).toBeNull();
    routes.me = () => [200, { signedIn: true }];
    await click(button(el, "はじめる"));
    expect(pk.register).toHaveBeenCalledWith("yume-nikki");
    expect(el.querySelector("h1")?.textContent).toBe("夢日記");
  });

  test("ログインに失敗すれば理由を出す", async () => {
    pk.login.mockRejectedValue(new Error("パスキーを確かめられない"));
    const el = await render();
    await click(button(el, "パスキーでログイン"));
    expect(el.querySelector('[role="alert"]')?.textContent).toBe("パスキーを確かめられない");
    pk.login.mockRejectedValue("文字");
    await click(button(el, "パスキーでログイン"));
    expect(el.querySelector('[role="alert"]')?.textContent).toBe("失敗した");
  });
});

describe("ログインのあと", () => {
  test("見出し「夢日記」とログアウトのボタンが出る", async () => {
    const el = await render();
    expect(el.querySelector("h1")?.textContent).toBe("夢日記");
    expect(button(el, "ログアウト")).toBeDefined();
    expect(button(el, "はじめる")).toBeUndefined();
  });

  test("ログアウトで戻る (失敗しても)", async () => {
    let el = await render();
    await click(button(el, "ログアウト"));
    expect(calls).toContain("POST auth/logout");
    expect(button(el, "はじめる")).toBeDefined();
    document.body.replaceChildren();
    routes["auth/logout"] = () => [500, { error: "x" }];
    el = await render();
    await click(button(el, "ログアウト"));
    expect(button(el, "はじめる")).toBeDefined();
  });

  test("アカウントを消す: 確かめてから消して戻る。やめれば消さない", async () => {
    vi.stubGlobal(
      "confirm",
      vi.fn(() => false),
    );
    let el = await render();
    await click(button(el, "アカウントと全データを消す"));
    expect(calls).not.toContain("DELETE account");
    vi.stubGlobal(
      "confirm",
      vi.fn(() => true),
    );
    await click(button(el, "アカウントと全データを消す"));
    expect(calls).toContain("DELETE account");
    expect(button(el, "はじめる")).toBeDefined();
    document.body.replaceChildren();
    routes.account = () => [500, { error: "x" }];
    el = await render();
    await click(button(el, "アカウントと全データを消す"));
    expect(button(el, "はじめる")).toBeDefined();
  });

  test("書き出しのリンク", async () => {
    const el = await render();
    const a = el.querySelector("a");
    expect(a?.getAttribute("href")).toBe("/api/export");
    expect(a?.getAttribute("download")).toBe("yume-nikki.json");
  });
});

describe("同意", () => {
  test("規約のシートは幕を押すと閉じる。シートの中を押しても閉じない", async () => {
    routes.profile = () => [200, { handle: "ねむいアザラシ", agreedVersion: 0, termsVersion: 1 }];
    const el = await render();
    await click(button(el, "利用規約"));
    await click(el.querySelector(".sheet h2"));
    expect(el.querySelector('[role="dialog"]')).not.toBeNull();
    await click(el.querySelector(".veil"));
    expect(el.querySelector('[role="dialog"]')).toBeNull();
  });

  test("ログインできて profile だけ読めないときは、黙って戻さず理由を出し、もう一度読める", async () => {
    let ok = false;
    routes.profile = () =>
      ok
        ? [200, { handle: "ねむいアザラシ", agreedVersion: 1, termsVersion: 1 }]
        : [500, { error: "読めなかった" }];
    const el = await render();
    expect(el.querySelector('[role="alert"]')).not.toBeNull();
    expect(button(el, "はじめる")).toBeUndefined();
    ok = true;
    await click(button(el, "もう一度読む"));
    expect(el.querySelector("h1")?.textContent).toBe("夢日記");
  });

  test("送っている間は「同意してはじめる」を押せない。失敗すれば理由を出し、また押せる", async () => {
    routes.profile = () => [200, { handle: "ねむいアザラシ", agreedVersion: 0, termsVersion: 1 }];
    let answer: (r: Response) => void = () => {};
    const el = await render();
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockImplementationOnce(() => new Promise<Response>((r) => (answer = r)));
    await click(el.querySelector('input[type="checkbox"]'));
    const go = button(el, "同意してはじめる") as HTMLButtonElement;
    await click(go);
    expect(go.disabled).toBe(true);
    await act(async () => answer(new Response(JSON.stringify({ error: "失敗" }), { status: 500 })));
    await act(async () => {});
    expect(el.querySelector('[role="alert"]')).not.toBeNull();
    expect(go.disabled).toBe(false);
  });
});
