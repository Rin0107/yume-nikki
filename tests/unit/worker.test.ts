// Worker の入口と API を、通しで確かめる (D1 はテスト用の SQLite、Google の公開鍵はテストの鍵に差し替え)。
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { CLIENT_ID, mint, stubGoogleCerts } from "./google-key";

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
    GOOGLE_CLIENT_ID: CLIENT_ID,
    ASSETS: {
      fetch: async (r: Request) => new Response(`asset ${new URL(r.url).pathname}`),
    } as unknown as Fetcher,
  };
  stubGoogleCerts();
});
afterEach(() => {
  vi.unstubAllGlobals();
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

let subs = 0;

/** Google から戻った id_token を渡すところまで。 */
async function googleIn(sub: string, cookie?: string) {
  const s = await call("POST", "/api/auth/google/start", cookie === undefined ? {} : { cookie });
  const q = new URL(s.body.url as string).searchParams;
  const idToken = await mint({ sub, nonce: q.get("nonce") });
  return call("POST", "/api/auth/google/finish", {
    body: { state: q.get("state"), idToken },
    ...(cookie === undefined ? {} : { cookie }),
  });
}

/** Google で入った Cookie を返す (sub を変えれば別の人)。 */
async function signUp(sub = `sub-${++subs}`): Promise<string> {
  const v = await googleIn(sub);
  expect(v.body).toEqual({ ok: true });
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
      const { res, body } = await call("POST", "/api/auth/google/start", { origin });
      expect(res.status).toBe(403);
      expect(body).toEqual({ error: "origin が違う" });
    }
    expect((await call("POST", "/api/auth/google/start")).res.status).toBe(200);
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

describe("ログイン (Google だけ)", () => {
  test("Google で入ると、セッションの Cookie が付き、me が通る。sub はそのまま残さない", async () => {
    const cookie = await signUp("google-sub-1");
    expect(cookie).toMatch(/^__Host-sid=[A-Za-z0-9_-]{43}$/);
    expect((await call("GET", "/api/me", { cookie })).body).toEqual({ signedIn: true });
    expect(JSON.stringify(d1.rows("SELECT * FROM google_logins"))).not.toContain("google-sub-1");
    expect(d1.rows("SELECT * FROM google_logins")).toHaveLength(1);
  });

  test("start は Google の URL (openid だけ・戻り先は ORIGIN の /・nonce と state)", async () => {
    const { body } = await call("POST", "/api/auth/google/start");
    const u = new URL(body.url as string);
    expect(`${u.origin}${u.pathname}`).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(Object.fromEntries(u.searchParams)).toMatchObject({
      client_id: CLIENT_ID,
      redirect_uri: `${ORIGIN}/`,
      response_type: "id_token",
      scope: "openid",
      prompt: "select_account",
    });
    expect(u.searchParams.get("nonce")).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(u.searchParams.get("state")).toMatch(/^[A-Za-z0-9_-]{22}$/);
  });

  test("同じ Google ならいつも同じ人。ログアウトで消える", async () => {
    const a = await signUp("same");
    await call("POST", "/api/dreams", {
      cookie: a,
      body: { body: "海", dreamtOn: "2026-11-28", isPublic: false },
    });
    const out = await call("POST", "/api/auth/logout", { cookie: a });
    expect(out.res.headers.get("Set-Cookie")).toContain("Max-Age=0");
    expect((await call("GET", "/api/me", { cookie: a })).body).toEqual({ signedIn: false });
    const b = await signUp("same");
    expect(b).not.toBe(a);
    expect(d1.rows("SELECT * FROM users")).toHaveLength(1);
  });

  test("パスキーのころのセッションが残っていれば、その人に Google をつなぐ (引き継ぎ)。2 つ目の Google はつながない", async () => {
    const old = await signUp("first");
    expect((await call("GET", "/api/auth/google", { cookie: old })).body).toEqual({ linked: true });
    d1.db.exec("DELETE FROM google_logins"); // パスキーのころの人 (Google がつながっていない) にする
    expect((await call("GET", "/api/auth/google", { cookie: old })).body).toEqual({ linked: false });
    expect((await call("GET", "/api/auth/google")).res.status).toBe(401);
    const v = await googleIn("second", old);
    expect(v.body).toEqual({ ok: true });
    expect((await call("GET", "/api/auth/google", { cookie: old })).body).toEqual({ linked: true });
    expect(d1.rows("SELECT * FROM users")).toHaveLength(1);
    const again = await googleIn("third", old);
    expect(again.body).toEqual({ ok: true });
    expect(d1.rows("SELECT * FROM users")).toHaveLength(2);
  });

  test("確かめられなければ 401 (Cookie なし)。state は 1 回だけ。形が違えば 400", async () => {
    const s = await call("POST", "/api/auth/google/start");
    const q = new URL(s.body.url as string).searchParams;
    const wrongNonce = await call("POST", "/api/auth/google/finish", {
      body: { state: q.get("state"), idToken: await mint({ sub: "x", nonce: "other" }) },
    });
    expect(wrongNonce.res.status).toBe(401);
    expect(wrongNonce.body).toEqual({ error: "Google でのログインを確かめられない" });
    expect(wrongNonce.res.headers.get("Set-Cookie")).toBeNull();
    const reuse = await call("POST", "/api/auth/google/finish", {
      body: { state: q.get("state"), idToken: await mint({ sub: "x", nonce: q.get("nonce") }) },
    });
    expect(reuse.res.status).toBe(401);
    for (const body of [
      {},
      { state: "a/b", idToken: "a.b.c" },
      { state: "a", idToken: "a.b" },
      { state: "a", idToken: `a.b.${"c".repeat(4096)}` },
    ])
      expect((await call("POST", "/api/auth/google/finish", { body })).res.status).toBe(400);
    expect(
      (await call("POST", "/api/auth/google/finish", { body: "{", type: "application/json" })).res.status,
    ).toBe(400);
  });

  test("クライアント ID がなければ 503 (準備ができていない)", async () => {
    for (const id of [undefined, ""]) {
      env.GOOGLE_CLIENT_ID = id;
      for (const p of ["start", "finish"]) {
        const { res, body } = await call("POST", `/api/auth/google/${p}`);
        expect(res.status).toBe(503);
        expect(body).toEqual({ error: "Google のログインの準備ができていない" });
      }
    }
  });

  test("パスキーの道はもうない", async () => {
    const cookie = await signUp();
    for (const p of [
      "auth/register/options",
      "auth/login/options",
      "auth/register/verify",
      "auth/login/verify",
    ])
      expect((await call("POST", `/api/${p}`, { cookie, body: {} })).res.status, p).toBe(404);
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
    for (const t of ["users", "google_logins", "logins", "profiles", "dreams"])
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
