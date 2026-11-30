// Worker の入口と API を、通しで確かめる (D1 はテスト用の SQLite、パスキーの暗号は差し替え)。
import { beforeEach, describe, expect, test, vi } from "vitest";

const sw = vi.hoisted(() => ({
  generateRegistrationOptions: vi.fn(async () => ({ challenge: "c" })),
  generateAuthenticationOptions: vi.fn(async () => ({ challenge: "c" })),
  verifyRegistrationResponse: vi.fn(),
  verifyAuthenticationResponse: vi.fn(),
}));
vi.mock("@simplewebauthn/server", () => sw);

import { MAX_BODY_BYTES, readJson } from "../../src/worker/api";
import worker, { route, type Env } from "../../src/worker/index";
import { TERMS_VERSION } from "../../src/terms";
import { fakeEnv } from "./fake-d1";

const ORIGIN = "https://closet.example.workers.dev";
const NOW = 1_800_000_000_000;
let env: Env;
let d1: ReturnType<typeof fakeEnv>["d1"];

beforeEach(() => {
  const f = fakeEnv();
  d1 = f.d1;
  env = {
    ...f.env,
    ORIGIN,
    ASSETS: {
      fetch: async (r: Request) => new Response(`asset ${new URL(r.url).pathname}`),
    } as unknown as Fetcher,
  };
  let n = 0;
  sw.verifyRegistrationResponse.mockImplementation(async () => ({
    verified: true,
    registrationInfo: {
      credential: { id: `cred-${++n}`, publicKey: new Uint8Array([1]), counter: 0, transports: [] },
    },
  }));
  sw.verifyAuthenticationResponse.mockResolvedValue({
    verified: true,
    authenticationInfo: { newCounter: 1 },
  });
});

function req(
  method: string,
  path: string,
  opts: { body?: unknown; cookie?: string; origin?: string | null; type?: string } = {},
) {
  const headers: Record<string, string> = {};
  if (opts.origin !== null) headers.Origin = opts.origin ?? ORIGIN;
  if (opts.cookie) headers.Cookie = opts.cookie;
  if (opts.body !== undefined) headers["Content-Type"] = opts.type ?? "application/json";
  return new Request(`${ORIGIN}${path}`, {
    method,
    headers,
    body:
      opts.body === undefined
        ? undefined
        : typeof opts.body === "string"
          ? opts.body
          : JSON.stringify(opts.body),
  });
}

async function call(method: string, path: string, opts: Parameters<typeof req>[2] = {}) {
  const res = await worker.fetch(req(method, path, opts), env);
  return { res, body: (await res.json()) as Record<string, unknown> };
}

/** 登録してログインした Cookie を返す。 */
async function signUp(): Promise<string> {
  const o = await call("POST", "/api/auth/register/options", { body: { displayName: "わたし" } });
  const v = await call("POST", "/api/auth/register/verify", {
    body: { challengeId: o.body.challengeId, response: { id: "x" } },
  });
  return (v.res.headers.get("Set-Cookie") as string).split(";")[0] as string;
}

describe("入口", () => {
  test("/api/ の外は静的ファイルに守りのヘッダーを付けて返す", async () => {
    const res = await worker.fetch(new Request(`${ORIGIN}/a/b`), env);
    expect(await res.text()).toBe("asset /a/b");
    expect(res.headers.get("Content-Security-Policy")).toContain("default-src 'self'");
    expect(res.headers.get("Cache-Control")).toBeNull();
  });

  test("GET 以外は Origin が同じときだけ (ないとき・違うときは 403)", async () => {
    for (const origin of [null, "https://evil.example", "http://closet.example.workers.dev"]) {
      const { res, body } = await call("POST", "/api/auth/login/options", { origin });
      expect(res.status).toBe(403);
      expect(body).toEqual({ error: "origin が違う" });
    }
    expect((await call("POST", "/api/auth/login/options")).res.status).toBe(200);
  });

  test("ログインしていなければ 401 で、Cookie を消す", async () => {
    for (const [m, p] of [
      ["GET", "/api/dreams"],
      ["DELETE", "/api/account"],
    ] as const) {
      const { res, body } = await call(m, p, { cookie: "__Host-sid=" + "A".repeat(43) });
      expect(res.status).toBe(401);
      expect(body).toEqual({ error: "ログインしていない" });
      expect(res.headers.get("Set-Cookie")).toBe(
        "__Host-sid=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Strict",
      );
      expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    }
  });

  test("ログインしていなければ me は 200 で signedIn: false、Cookie を消す", async () => {
    for (const cookie of [undefined, "__Host-sid=" + "A".repeat(43)]) {
      const { res, body } = await call("GET", "/api/me", cookie ? { cookie } : {});
      expect(res.status).toBe(200);
      expect(body).toEqual({ signedIn: false });
      expect(res.headers.get("Set-Cookie")).toBe(
        "__Host-sid=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Strict",
      );
      expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    }
  });

  test("中で失敗すれば中身を出さず 500 (ログは固定の文だけ)", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    env.DB = {
      prepare: () => {
        throw new Error("secret detail");
      },
    } as never;
    const cookie = "__Host-sid=" + "A".repeat(43);
    const { res, body } = await call("GET", "/api/me", { cookie });
    expect(res.status).toBe(500);
    expect(body).toEqual({ error: "失敗した" });
    expect(err).toHaveBeenCalledWith("api: 処理に失敗した");
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    err.mockRestore();
  });
});

describe("ログイン", () => {
  test("登録すると、セッションの Cookie が付き、me が通る。表示名は保存しない", async () => {
    const cookie = await signUp();
    expect(cookie).toMatch(/^__Host-sid=[A-Za-z0-9_-]{43}$/);
    expect((await call("GET", "/api/me", { cookie })).body).toEqual({ signedIn: true });
    expect(JSON.stringify(d1.rows("SELECT * FROM users"))).not.toContain("わたし");
    expect((sw.generateRegistrationOptions.mock.calls as unknown[][])[0]?.[0]).toMatchObject({
      userName: "わたし",
    });
  });

  test("表示名がなければアプリの名前", async () => {
    await call("POST", "/api/auth/register/options", { body: {} });
    expect((sw.generateRegistrationOptions.mock.calls as unknown[][]).at(-1)?.[0]).toMatchObject({
      userName: "夢日記",
    });
  });

  test("ログインすると新しいセッション。ログアウトで消える", async () => {
    await signUp();
    const o = await call("POST", "/api/auth/login/options");
    const v = await call("POST", "/api/auth/login/verify", {
      body: { challengeId: o.body.challengeId, response: { id: "cred-1" } },
    });
    expect(v.res.status).toBe(200);
    const cookie = (v.res.headers.get("Set-Cookie") as string).split(";")[0] as string;
    expect((await call("GET", "/api/me", { cookie })).res.status).toBe(200);
    const out = await call("POST", "/api/auth/logout", { cookie });
    expect(out.res.headers.get("Set-Cookie")).toContain("Max-Age=0");
    expect((await call("GET", "/api/me", { cookie })).body).toEqual({ signedIn: false });
    expect((await call("GET", "/api/dreams", { cookie })).res.status).toBe(401);
  });

  test("確かめられなければ 401、形が違えば 400", async () => {
    const o = await call("POST", "/api/auth/login/options");
    const bad = await call("POST", "/api/auth/login/verify", {
      body: { challengeId: o.body.challengeId, response: { id: "nope" } },
    });
    expect(bad.res.status).toBe(401);
    expect(bad.body).toEqual({ error: "パスキーを確かめられない" });
    expect(bad.res.headers.get("Set-Cookie")).toBeNull();
    for (const body of [
      {},
      { challengeId: "a/b", response: { id: "x" } },
      { challengeId: "a", response: {} },
      { challengeId: "a", response: { id: "" } },
    ]) {
      expect((await call("POST", "/api/auth/register/verify", { body })).res.status).toBe(400);
    }
    expect(
      (await call("POST", "/api/auth/register/options", { body: { displayName: "x".repeat(41) } })).res
        .status,
    ).toBe(400);
    expect(
      (await call("POST", "/api/auth/register/options", { body: "{", type: "application/json" })).res.status,
    ).toBe(400);
  });
});

describe("夢", () => {
  test("Spec_PrivateOwnerOnly: 非公開の夢は別の利用者の GET feed に出ない", async () => {
    const a = await signUp();
    const b = await signUp();
    for (const cookie of [a, b])
      await call("POST", "/api/agree", { cookie, body: { version: TERMS_VERSION } });
    await call("POST", "/api/dreams", {
      cookie: a,
      body: { body: "ひみつの夢", dreamtOn: "2026-11-28", isPublic: false },
    });
    const feed = await call("GET", "/api/feed", { cookie: b });
    expect(feed.res.status).toBe(200);
    expect(feed.body).toEqual({ dreams: [] });
  });

  test("通報した人・ミュートした人は、書いた人の GET dreams・export・mutes の答えに出ない", async () => {
    const a = await signUp();
    const b = await signUp();
    for (const cookie of [a, b])
      await call("POST", "/api/agree", { cookie, body: { version: TERMS_VERSION } });
    const handleB = (await call("GET", "/api/profile", { cookie: b })).body.handle as string;
    const id = (
      await call("POST", "/api/dreams", {
        cookie: a,
        body: { body: "空を泳いだ", dreamtOn: "2026-11-28", isPublic: true },
      })
    ).body.id as string;
    expect((await call("POST", `/api/dreams/${id}/report`, { cookie: b })).body).toEqual({ ok: true });
    expect((await call("POST", `/api/dreams/${id}/mute`, { cookie: b })).body).toEqual({ ok: true });
    const users = d1.rows("SELECT id FROM users") as { id: string }[];
    for (const path of ["/api/dreams", "/api/export", "/api/mutes"]) {
      const text = JSON.stringify((await call("GET", path, { cookie: a })).body);
      expect(text).not.toContain(handleB);
      expect(text).not.toMatch(/report|mute[ds]?_?user/i);
      for (const u of users) expect(text).not.toContain(u.id);
    }
    expect((await call("GET", "/api/mutes", { cookie: a })).body).toEqual({ mutes: [] });
  });

  test("通報とミュートは 1 時間に 30 回まで (429)。ミュートは全部で 1000 人まで (400)", async () => {
    const a = await signUp();
    const b = await signUp();
    for (const cookie of [a, b])
      await call("POST", "/api/agree", { cookie, body: { version: TERMS_VERSION } });
    const id = (
      await call("POST", "/api/dreams", {
        cookie: a,
        body: { body: "空を泳いだ", dreamtOn: "2026-11-28", isPublic: true },
      })
    ).body.id as string;
    for (const action of ["report", "mute"]) {
      for (let i = 0; i < 30; i++)
        expect((await call("POST", `/api/dreams/${id}/${action}`, { cookie: b })).res.status).toBe(200);
      const r = await call("POST", `/api/dreams/${id}/${action}`, { cookie: b });
      expect(r.res.status).toBe(429);
      expect(r.body).toEqual({ error: "少し時間をおいてから" });
    }
    d1.db.exec("DELETE FROM actions");
    d1.db.exec("DELETE FROM mutes");
    // b (夢を書いていない人) が、もう 1000 人をミュートしている
    const muter = (
      d1.rows("SELECT user_id FROM profiles WHERE user_id NOT IN (SELECT user_id FROM dreams)") as {
        user_id: string;
      }[]
    )[0]?.user_id as string;
    const user = d1.db.prepare("INSERT INTO users (id, created_at) VALUES (?, 0)");
    const mute = d1.db.prepare("INSERT INTO mutes (user_id, muted_user, created_at) VALUES (?, ?, 0)");
    for (let i = 0; i < 1000; i++) {
      user.run(`m${i}`);
      mute.run(muter, `m${i}`);
    }
    const over = await call("POST", `/api/dreams/${id}/mute`, { cookie: b });
    expect(over.res.status).toBe(400);
    expect(over.body).toEqual({ error: "ミュートは 1000 人まで" });
  });

  test("スタンプを押した人は、書いた人の GET dreams・GET feed の答えに出ない", async () => {
    const a = await signUp();
    const b = await signUp();
    for (const cookie of [a, b])
      await call("POST", "/api/agree", { cookie, body: { version: TERMS_VERSION } });
    const handleB = (await call("GET", "/api/profile", { cookie: b })).body.handle as string;
    const id = (
      await call("POST", "/api/dreams", {
        cookie: a,
        body: { body: "空を泳いだ", dreamtOn: "2026-11-28", isPublic: true },
      })
    ).body.id as string;
    const s = await call("POST", `/api/dreams/${id}/stamps`, { cookie: b, body: { kind: "seen" } });
    expect(s.body).toEqual({ ok: true, on: true });
    const users = d1.rows("SELECT id FROM users") as { id: string }[];
    for (const path of ["/api/dreams", "/api/feed"]) {
      const text = JSON.stringify((await call("GET", path, { cookie: a })).body);
      expect(text).not.toContain(handleB);
      for (const u of users) expect(text).not.toContain(u.id);
    }
    const feed = (await call("GET", "/api/feed", { cookie: a })).body.dreams as Record<string, unknown>[];
    expect(feed[0]).toMatchObject({ stamps: { seen: 1 }, mine: [] });
  });

  test("Spec_PrivateOwnerOnly: ほかの人の夢は直せない・消せない・見えない (404)", async () => {
    const a = await signUp();
    const b = await signUp();
    for (const cookie of [a, b])
      await call("POST", "/api/agree", { cookie, body: { version: TERMS_VERSION } });
    const id = (
      await call("POST", "/api/dreams", {
        cookie: a,
        body: { body: "空を泳いだ", dreamtOn: "2026-11-28", isPublic: false },
      })
    ).body.id as string;
    expect(
      (await call("PATCH", `/api/dreams/${id}`, { cookie: b, body: { isPublic: true } })).res.status,
    ).toBe(404);
    expect((await call("DELETE", `/api/dreams/${id}`, { cookie: b })).res.status).toBe(404);
    expect((await call("GET", "/api/dreams", { cookie: b })).body).toEqual({ dreams: [] });
    const mine = (await call("GET", "/api/dreams", { cookie: a })).body.dreams as Record<string, unknown>[];
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ id, body: "空を泳いだ", isPublic: false });
  });
});

describe("書き出しとアカウント", () => {
  test("書き出しは自分のユーザー名と夢 (非公開も) だけ。ほかの人には届かない", async () => {
    const a = await signUp();
    const b = await signUp();
    await call("POST", "/api/agree", { cookie: a, body: { version: TERMS_VERSION } });
    await call("POST", "/api/dreams", {
      cookie: a,
      body: { body: "ひみつの夢", dreamtOn: "2026-11-28", isPublic: false },
    });
    const handle = (await call("GET", "/api/profile", { cookie: a })).body.handle;
    const mine = (await call("GET", "/api/export", { cookie: a })).body;
    expect(Object.keys(mine).sort()).toEqual(["dreams", "handle"]);
    expect(mine.handle).toBe(handle);
    expect(mine.dreams).toEqual([expect.objectContaining({ body: "ひみつの夢", isPublic: false })]);
    expect((await call("GET", "/api/export", { cookie: b })).body.dreams).toEqual([]);
  });

  test("アカウントを消すと全部消え、Cookie も消える", async () => {
    const cookie = await signUp();
    await call("POST", "/api/agree", { cookie, body: { version: TERMS_VERSION } });
    await call("POST", "/api/dreams", {
      cookie,
      body: { body: "消える夢", dreamtOn: "2026-11-28", isPublic: true },
    });
    const del = await call("DELETE", "/api/account", { cookie });
    expect(del.body).toEqual({ ok: true });
    expect(del.res.headers.get("Set-Cookie")).toContain("Max-Age=0");
    for (const t of ["users", "passkeys", "logins", "profiles", "dreams"])
      expect(d1.rows(`SELECT * FROM ${t}`)).toHaveLength(0);
  });

  test("知らない道・形の違う ID・深すぎる道は 404", async () => {
    const cookie = await signUp();
    for (const [m, p] of [
      ["GET", "/api/nope"],
      ["GET", "/api/dreams/a"],
      ["PUT", "/api/dreams"],
      ["GET", "/api/dreams/a/other"],
      ["PATCH", "/api/dreams/a/x"],
      ["POST", "/api/dreams/a"],
      ["GET", "/api/export/a"],
      ["POST", "/api/me"],
    ] as const) {
      expect((await call(m, p, { cookie })).res.status, `${m} ${p}`).toBe(404);
    }
  });
});

describe("本文", () => {
  test("JSON でなければ・上限を超えれば・壊れていれば null。上限ちょうどは読む", async () => {
    const mk = (body: string, type = "application/json") =>
      new Request(ORIGIN, { method: "POST", body, headers: { "Content-Type": type } });
    expect(await readJson(mk('{"a":1}'))).toEqual({ a: 1 });
    expect(await readJson(mk('{"a":1}', "text/plain"))).toBeNull();
    expect(await readJson(new Request(ORIGIN, { method: "POST", body: "{}" }))).toBeNull();
    expect(await readJson(new Request(ORIGIN, { method: "POST" }))).toBeNull();
    expect(await readJson(mk("{"))).toBeNull();
    const at = `"${"a".repeat(MAX_BODY_BYTES - 2)}"`;
    expect(await readJson(mk(at))).toBe("a".repeat(MAX_BODY_BYTES - 2));
    expect(await readJson(mk(`"${"a".repeat(MAX_BODY_BYTES - 1)}"`))).toBeNull();
  });
  test("route は時刻を受け取る (期限の切れたセッションは通らない)", async () => {
    const cookie = await signUp();
    expect(
      (await route(req("GET", "/api/dreams", { cookie }), env, Date.now() + 31 * 24 * 3600 * 1000)).status,
    ).toBe(401);
    expect(NOW).toBeGreaterThan(0);
  });
});
