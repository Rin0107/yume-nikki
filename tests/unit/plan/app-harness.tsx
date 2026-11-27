// 計画 v0.1 の受け入れテストが使う、App を描く道具 (wk が sha256 で固定する。変えない)
// 使う側のテストは、先頭で "../../../src/passkey" を vi.mock してから、これを import する。
import { act } from "react";
import { createRoot } from "react-dom/client";
import { vi } from "vitest";
import { App } from "../../../src/App";

export type Handler = (method: string, body: unknown, url: string) => [number, unknown];

export const DREAMS = [
  {
    id: "d3",
    body: "歯が全部抜ける夢。また",
    dreamtOn: "2026-11-25",
    isPublic: false,
    createdAt: 30,
    updatedAt: 30,
  },
  {
    id: "d2",
    body: "エレベーターが横に動いて、知らない駅に着いた",
    dreamtOn: "2026-11-26",
    isPublic: true,
    createdAt: 20,
    updatedAt: 20,
  },
  {
    id: "d1",
    body: "海の上の学校。先生が猫だった",
    dreamtOn: "2026-11-26",
    isPublic: false,
    createdAt: 10,
    updatedAt: 10,
  },
];

export const FEED = [
  {
    id: "p1",
    body: "空を泳いでいたら、雲がわたあめの味だった",
    dreamtOn: "2026-11-26",
    handle: "ねむいアザラシ",
    createdAt: new Date(2026, 10, 26, 6, 57).getTime(),
    stamps: { seen: 4, scary: 0, odd: 0, nice: 12 },
    mine: ["nice"],
  },
  {
    id: "p2",
    body: "試験の日なのに教室が見つからない",
    dreamtOn: "2026-11-26",
    handle: "青いまくら",
    createdAt: new Date(2026, 10, 26, 6, 20).getTime(),
    stamps: { seen: 0, scary: 0, odd: 0, nice: 0 },
    mine: [],
  },
];

export interface World {
  routes: Record<string, Handler>;
  calls: string[];
}

/** 2026-11-26 7:00 (日の出のあと)。ログインして同意済みの人として始める。 */
export function setup(): World {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 26, 7, 0, 0));
  const world: World = {
    calls: [],
    routes: {
      me: () => [200, { signedIn: true }],
      profile: () => [200, { handle: "ねむいアザラシ", agreedVersion: 1, termsVersion: 1 }],
      agree: () => [200, { ok: true }],
      dreams: (m) => (m === "POST" ? [201, { id: "new" }] : [200, { dreams: DREAMS }]),
      feed: () => [200, { dreams: FEED }],
      mutes: (m) => (m === "GET" ? [200, { mutes: [] }] : [200, { ok: true }]),
      "auth/logout": () => [200, { ok: true }],
      account: () => [200, { ok: true }],
    },
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: { method?: string; body?: string }) => {
      const m = init?.method ?? "GET";
      const path = url.replace("/api/", "");
      world.calls.push(`${m} ${path}${init?.body ? " " + init.body : ""}`);
      const key = path.split("?")[0] as string;
      const h =
        world.routes[key] ??
        (/^dreams\/[^/]+(\/\w+)?$/.test(key) ? () => [200, { ok: true, on: true }] : undefined);
      const [status, body] = h
        ? h(m, init?.body ? JSON.parse(init.body) : undefined, url)
        : [404, { error: "見つからない" }];
      return new Response(JSON.stringify(body), { status });
    }),
  );
  vi.stubGlobal(
    "confirm",
    vi.fn(() => true),
  );
  return world;
}

export function teardown() {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
  localStorage.clear();
  document.body.replaceChildren();
  document.documentElement.removeAttribute("data-sky");
}

export const settle = async () => {
  for (let i = 0; i < 8; i++) await act(async () => {});
};

export async function render(): Promise<HTMLElement> {
  const el = document.createElement("div");
  document.body.appendChild(el);
  await act(async () => createRoot(el).render(<App />));
  await settle();
  return el;
}

export async function click(el: Element | null | undefined) {
  if (!el) throw new Error("押すものがない");
  await act(async () => (el as HTMLElement).click());
  await settle();
}

/** React の制御された入力欄に文字を入れる。 */
export async function type(el: Element | null | undefined, text: string) {
  if (!el) throw new Error("入力欄がない");
  const input = el as HTMLInputElement | HTMLTextAreaElement;
  const proto = Object.getPrototypeOf(input) as object;
  const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  await act(async () => {
    setter?.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await settle();
}

export const buttons = (root: Element) => [...root.querySelectorAll("button")];
export const button = (root: Element, text: string) =>
  buttons(root).find((b) => b.textContent?.trim() === text || b.getAttribute("aria-label") === text);

/** 下のタブ (nav[aria-label="画面"]) で画面を変える。 */
export const tab = async (el: Element, name: "書く" | "日記" | "みんなの夢") =>
  click(button(el.querySelector('nav[aria-label="画面"]') as Element, name));

export const dialog = (name: string) => document.querySelector(`[role="dialog"][aria-label="${name}"]`);
