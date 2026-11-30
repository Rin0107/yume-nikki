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
    expect(el.querySelector('section[aria-label="書く"]')).not.toBeNull();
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
  test("書く の画面と、ログアウトのボタンが出る", async () => {
    const el = await render();
    expect(el.querySelector('section[aria-label="書く"]')).not.toBeNull();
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

  test("下のタブで 日記・みんなの夢 に切り替え、書く に戻る", async () => {
    const el = await render();
    const nav = el.querySelector('nav[aria-label="画面"]') as HTMLElement;
    await click(button(nav, "日記"));
    expect(el.querySelector('section[aria-label="日記"]')).not.toBeNull();
    expect(el.querySelector('section[aria-label="書く"]')).toBeNull();
    expect(button(nav, "日記")?.getAttribute("aria-current")).toBe("page");
    expect(button(nav, "書く")?.hasAttribute("aria-current")).toBe(false);
    await click(button(nav, "みんなの夢"));
    expect(el.querySelector('section[aria-label="みんなの夢"]')).not.toBeNull();
    await click(button(nav, "書く"));
    expect(el.querySelector('section[aria-label="書く"]')).not.toBeNull();
  });

  test("日記は開くたびに読み直すので、書いたあと日記に戻ると新しい夢が出る (#155)", async () => {
    const saved: { body: string; dreamtOn: string; isPublic: boolean }[] = [];
    routes.dreams = (m, body) => {
      if (m === "POST") {
        saved.unshift(JSON.parse(body as string) as (typeof saved)[number]);
        return [201, { id: `n${saved.length}` }];
      }
      return [
        200,
        { dreams: saved.map((d, i) => ({ id: `n${i}`, ...d, createdAt: 100 - i, updatedAt: 100 - i })) },
      ];
    };
    const el = await render();
    const nav = el.querySelector('nav[aria-label="画面"]') as HTMLElement;
    await click(button(nav, "日記"));
    expect(el.querySelector("button[data-dream]")).toBeNull();
    await click(button(nav, "書く"));
    const area = el.querySelector("textarea") as HTMLTextAreaElement;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set?.call(area, "雲の上の駅");
      area.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await click(button(el, "日記に残す"));
    await click(button(nav, "日記"));
    expect(calls.filter((c) => c === "GET dreams")).toHaveLength(2);
    expect(el.querySelector("button[data-dream]")?.textContent).toContain("雲の上の駅");
  });

  test("書く: 空白だけなら送らない。送っている間は押せない。Error でない失敗は「失敗した」", async () => {
    routes.dreams = () => [201, { id: "x" }];
    const el = await render();
    const area = el.querySelector("textarea") as HTMLTextAreaElement;
    const put = async (t: string) =>
      act(async () => {
        Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set?.call(area, t);
        area.dispatchEvent(new Event("input", { bubbles: true }));
      });
    await put("   ");
    await click(button(el, "日記に残す"));
    expect(calls.filter((c) => c.startsWith("POST dreams"))).toEqual([]);
    let answer: (r: Response) => void = () => {};
    vi.mocked(fetch).mockImplementationOnce(() => new Promise<Response>((r) => (answer = r)));
    await put("夢");
    const go = button(el, "日記に残す") as HTMLButtonElement;
    await click(go);
    expect(go.disabled).toBe(true);
    await act(async () => answer(new Response(JSON.stringify({ id: "x" }), { status: 201 })));
    await act(async () => {});
    expect(go.disabled).toBe(false);
    vi.mocked(fetch).mockRejectedValueOnce("文字");
    await put("夢");
    await click(go);
    expect(el.querySelector('[role="alert"]')?.textContent).toBe("失敗した");
  });

  test("書く: 上の段は日の出の前なら「日の出 H:MM」だけ、あとは「おはよう · 」を付ける", async () => {
    const { skyLine } = await import("../../src/Write");
    const [date, sun] = skyLine(new Date(Date.UTC(2026, 10, 25, 19, 0)));
    expect(date).toMatch(/^\d{1,2}\.\d{2} [A-Z]{3}$/);
    expect(sun).toMatch(/^日の出 6:\d{2}$/);
    expect(skyLine(new Date(Date.UTC(2026, 10, 26, 3, 0)))[1]).toMatch(/^おはよう · 日の出 6:\d{2}$/);
    expect(skyLine()[0]).toMatch(/^\d{1,2}\.\d{2} [A-Z]{3}$/);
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
    expect(el.querySelector('section[aria-label="書く"]')).not.toBeNull();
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
