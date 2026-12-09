// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const pk = vi.hoisted(() => ({ startGoogle: vi.fn(), finishGoogle: vi.fn(async () => false) }));
vi.mock("../../src/google", () => pk);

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
const sheet = (label: string) =>
  document.querySelector<HTMLElement>(`[role="dialog"][aria-label="${label}"]`) as HTMLElement;
/** 日記のタブを開き、右上の丸を押して、アカウントのシートを返す */
async function account(el: HTMLElement): Promise<HTMLElement> {
  await click(button(el.querySelector('nav[aria-label="画面"]') as HTMLElement, "日記"));
  await click(el.querySelector('section[aria-label="日記"] button[aria-label="アカウント"]'));
  return sheet("アカウント");
}

test("today は手元の日付 (YYYY-MM-DD)", () => {
  expect(today(new Date(2026, 0, 5))).toBe("2026-01-05");
  expect(today(new Date(2026, 10, 15))).toBe("2026-11-15");
  expect(today()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
});

describe("ログインの前", () => {
  beforeEach(() => {
    routes.me = () => [401, { error: "ログインしていない" }];
  });

  test("見出しと一言のキャッチと、Google ではじめるのボタンだけ (パスキーはない)", async () => {
    const el = await render();
    expect(el.querySelector("h1")?.textContent).toBe("夢日記");
    expect(el.querySelector("h1 + p")?.textContent).toBe("起きてすぐの夢の断片を、10 秒で残す");
    expect(button(el, "Google ではじめる")).toBeDefined();
    expect(el.textContent).not.toContain("パスキー");
  });

  test("Google ではじめる: 名前を聞かず、Google の画面へ移る。押しているあいだは押せない", async () => {
    pk.startGoogle.mockReturnValue(new Promise(() => {}));
    const el = await render();
    expect(el.querySelector("main input")).toBeNull();
    await click(button(el, "Google ではじめる"));
    expect(pk.startGoogle).toHaveBeenCalledTimes(1);
    expect(button(el, "Google ではじめる")?.disabled).toBe(true);
  });

  test("Google の画面へ移れなければ理由を出し、もう一度押せる", async () => {
    pk.startGoogle.mockRejectedValue(new Error("Google のログインの準備ができていない"));
    const el = await render();
    await click(button(el, "Google ではじめる"));
    expect(el.querySelector('[role="alert"]')?.textContent).toBe("Google のログインの準備ができていない");
    expect(button(el, "Google ではじめる")?.disabled).toBe(false);
    pk.startGoogle.mockRejectedValue("文字");
    await click(button(el, "Google ではじめる"));
    expect(el.querySelector('[role="alert"]')?.textContent).toBe("失敗した");
  });

  test("Google から戻ったら、ログインを済ませてから me を読む", async () => {
    const order: string[] = [];
    pk.finishGoogle.mockImplementation(async () => {
      order.push("finish");
      routes.me = () => [200, { signedIn: true }];
      return true;
    });
    const el = await render();
    expect(pk.finishGoogle).toHaveBeenCalledTimes(1);
    expect(el.querySelector('section[aria-label="書く"]')).not.toBeNull();
    expect(order).toEqual(["finish"]);
  });

  test("Google でのログインに失敗したら、はじめの画面に理由を出す", async () => {
    pk.finishGoogle.mockRejectedValue(new Error("Google でのログインを確かめられない"));
    const el = await render();
    expect(el.querySelector('[role="alert"]')?.textContent).toBe("Google でのログインを確かめられない");
    expect(button(el, "Google ではじめる")).toBeDefined();
  });
});

describe("ログインのあと", () => {
  test("書く の画面が出て、上の端にログアウトのボタンは置かない (アカウントのシートに移した)", async () => {
    const el = await render();
    expect(el.querySelector('section[aria-label="書く"]')).not.toBeNull();
    expect(button(el, "ログアウト")).toBeUndefined();
    expect(button(el, "Google ではじめる")).toBeUndefined();
  });

  test("パスキーのころの人 (Google がまだ) には、アカウントのシートに「Google をつなぐ」", async () => {
    routes["auth/google"] = () => [200, { linked: false }];
    const el = await render();
    const s = await account(el);
    expect(s.textContent).not.toContain("ログインGoogle");
    pk.startGoogle.mockRejectedValueOnce(new Error("Google のログインの準備ができていない"));
    await click(button(s, "Google をつなぐ"));
    expect(pk.startGoogle).toHaveBeenCalledTimes(1);
    expect(s.querySelector('[role="alert"]')?.textContent).toBe("Google のログインの準備ができていない");
    pk.startGoogle.mockRejectedValueOnce("文字");
    await click(button(s, "Google をつなぐ"));
    expect(s.querySelector('[role="alert"]')?.textContent).toBe("失敗した");
  });

  test("Google がつながっていれば (読めなくても)「ログイン / Google」の行だけ", async () => {
    routes["auth/google"] = () => [200, { linked: true }];
    let s = await account(await render());
    expect(button(s, "Google をつなぐ")).toBeUndefined();
    expect(s.textContent).toContain("ログインGoogle");
    document.body.replaceChildren();
    routes["auth/google"] = () => [500, { error: "x" }];
    s = await account(await render());
    expect(button(s, "Google をつなぐ")).toBeUndefined();
  });

  test("ログアウトで戻る (失敗しても)", async () => {
    let el = await render();
    await click(button(await account(el), "ログアウト"));
    expect(calls).toContain("POST auth/logout");
    expect(button(el, "Google ではじめる")).toBeDefined();
    document.body.replaceChildren();
    routes["auth/logout"] = () => [500, { error: "x" }];
    el = await render();
    await click(button(await account(el), "ログアウト"));
    expect(button(el, "Google ではじめる")).toBeDefined();
  });

  test("アカウントを削除: 確かめてから消して戻る。やめれば消さない", async () => {
    // 確かめはアプリのシート (role="alertdialog")。「やめる」なら消さず、「削除する」で消す
    const ask = () => document.querySelector('[role="alertdialog"]') as HTMLElement;
    let el = await render();
    await click(button(await account(el), "アカウントを削除"));
    await click(button(ask(), "やめる"));
    expect(calls).not.toContain("DELETE account");
    await click(button(sheet("アカウント"), "アカウントを削除"));
    await click(button(ask(), "削除する"));
    expect(calls).toContain("DELETE account");
    expect(button(el, "Google ではじめる")).toBeDefined();
    document.body.replaceChildren();
    // 失敗したら戻らず、シートに知らせる (消えたと思わせない)
    routes.account = () => [500, { error: "x" }];
    el = await render();
    await click(button(await account(el), "アカウントを削除"));
    await click(button(ask(), "削除する"));
    expect(button(el, "Google ではじめる")).toBeUndefined();
    expect(sheet("アカウント").querySelector('[role="alert"]')?.textContent).toBe("削除できませんでした");
    // もう一度押すと知らせを消してやり直し、ログインが切れていたら (401) はじめの画面に戻る
    routes.account = () => [401, { error: "ログインしていない" }];
    await click(button(sheet("アカウント"), "アカウントを削除"));
    await click(button(ask(), "削除する"));
    expect(button(el, "Google ではじめる")).toBeDefined();
  });

  test("アカウントのシートは「閉じる」と幕で閉じ、シートの中を押しても閉じない", async () => {
    const el = await render();
    let s = await account(el);
    await click(s.querySelector("span"));
    expect(sheet("アカウント")).not.toBeNull();
    await click(button(s, "閉じる"));
    expect(sheet("アカウント")).toBeNull();
    s = await account(el);
    await click(s.parentElement);
    expect(sheet("アカウント")).toBeNull();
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
    expect(go.disabled).toBe(true);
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

  test("データをダウンロードのリンクはアカウントのシートの中", async () => {
    const el = await render();
    expect(el.querySelector('a[href="/api/export"]')).toBeNull();
    const a = (await account(el)).querySelector("a");
    expect(a?.textContent).toBe("データをダウンロード");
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
    expect(button(el, "Google ではじめる")).toBeUndefined();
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
