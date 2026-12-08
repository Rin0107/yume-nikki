// ログインした利用者の API (/api/ の下、認証のあと)。工場が機能を足してよい側。
// 決まり: D1 には直接触れない (src/worker/db.ts の Store だけを使う。scripts/db-guard.mjs)。入力は全部 zod で検査し、大きさの上限をかける。
// 利用者 ID は index.ts がセッションから決めて渡す。クライアントから受け取らない。
import { z } from "zod";
import { randomHandle } from "../handle";
import { findPersonalInfo, visibleText } from "../pii";
import { STAMP_KINDS } from "../stamps";
import { TERMS_VERSION } from "../terms";
import { LIMITS, type Profile, type Store } from "./db";
import { randomId } from "./session";

export const MAX_BODY_BYTES = 524_288; // 512KB

const Id = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);

export const MAX_DREAM_CHARS = 500;
export const DREAMS_PER_HOUR = 30;
// 見えない字 (Cf) と空白だけの夢は空として断る
const DreamBody = z
  .string()
  .max(MAX_DREAM_CHARS)
  .refine((s) => visibleText(s).length > 0)
  .transform((s) => s.trim());

export const STAMPS_PER_HOUR = 120;
const StampInput = z.object({ kind: z.enum(STAMP_KINDS) });
const UnmuteInput = z.object({ handle: z.string().min(1).max(20) });
export const REPORTS_PER_HOUR = 30;
export const MUTES_PER_HOUR = 30;

/** 1 時間あたりの回数の上限。超えていれば 429、通れば記録して null。 */
async function throttle(c: Ctx, action: string, perHour: number): Promise<Response | null> {
  if ((await c.store.countActionsSince(c.userId, action, c.now - 3_600_000)) >= perHour)
    return json({ error: "少し時間をおいてから" }, 429);
  await c.store.logAction(c.userId, action, c.now);
  return null;
}

export const NewDreamInput = z.object({
  body: DreamBody,
  dreamtOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  isPublic: z.boolean(),
});

export const DreamPatchInput = z
  .object({ body: DreamBody.optional(), isPublic: z.boolean().optional() })
  .refine((p) => p.body !== undefined || p.isPublic !== undefined);

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

const notFound = () => json({ error: "見つからない" }, 404);
const bad = (error: string) => json({ error }, 400);

/** JSON の本文を、大きさの上限つきで読む。形が違えば null。 */
export async function readJson(req: Request): Promise<unknown> {
  const type = req.headers.get("Content-Type");
  if (type === null || !type.startsWith("application/json")) return null;
  const text = await req.text();
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

/** 道の形 (例: "PATCH dreams/:id")。ID は :id に置きかえる。形の違う ID は null。 */
export function routeKey(method: string, path: string): string | null {
  const [top, id, ...rest] = path.split("/");
  if (id === undefined) return `${method} ${top}`;
  if (!Id.safeParse(id).success) return null;
  return [`${method} ${top}`, ":id", ...rest].join("/");
}

type Ctx = { req: Request; id: string; store: Store; userId: string; now: number };
type Handler = (c: Ctx) => Promise<Response>;

/** 自分のプロフィール。なければランダムなユーザー名で作る (他人と重なれば選び直す。8 回とも重なれば 500)。 */
export async function profileOf(c: Ctx): Promise<Profile> {
  const have = await c.store.getProfile(c.userId);
  if (have !== null) return have;
  for (let i = 0; i < 8; i++) {
    const p = await c.store.ensureProfile(c.userId, randomHandle(), c.now);
    if (p !== null) return p;
  }
  throw new Error("ユーザー名を作れなかった");
}

/** 書く API の最初の検査: 規約に同意していなければ 403 (中身の検査の結果は返さない)。通れば null。 */
async function needAgreed(c: Ctx): Promise<Response | null> {
  if ((await profileOf(c)).agreedVersion < TERMS_VERSION) return json({ error: "規約に同意していない" }, 403);
  return null;
}

/** 書く前の検査: 個人が分かることがあれば 400。通れば null。同意は needAgreed で先に確かめる。 */
async function guardWrite(_c: Ctx, body: string | undefined): Promise<Response | null> {
  if (body !== undefined) {
    const kind = findPersonalInfo(body);
    if (kind !== null) return bad(`個人が分かること (${kind}) は書けない`);
  }
  return null;
}

const AgreeInput = z.object({ version: z.literal(TERMS_VERSION) });
const HandleInput = z.object({
  handle: z
    .string()
    .trim()
    .min(1)
    .max(20)
    .regex(/^[^\n\r\t]+$/),
});

/** 機能はここに足す。ハンドラーは Store の関数を呼ぶだけ (利用者 ID は c.userId)。 */
export const ROUTES = new Map<string, Handler>(
  Object.entries({
    // 利用者 ID は返さない (ユーザー名と同意の版だけ)
    "GET profile": async (c) => json({ ...(await profileOf(c)), termsVersion: TERMS_VERSION }),
    // ユーザー名を変える。本名を求めない。個人が分かることは使えない。ほかの人と同じ名前は 409
    "PATCH profile": async (c) => {
      const p = HandleInput.safeParse(await readJson(c.req));
      if (!p.success) return bad("ユーザー名の形が違う");
      const kind = findPersonalInfo(p.data.handle);
      if (kind !== null) return bad(`個人が分かること (${kind}) は書けない`);
      await profileOf(c);
      return (await c.store.setHandle(c.userId, p.data.handle)) === "taken"
        ? json({ error: "その名前はもう使われている" }, 409)
        : json({ ok: true });
    },
    "POST agree": async (c) => {
      const p = AgreeInput.safeParse(await readJson(c.req));
      if (!p.success) return bad("同意の形が違う");
      await profileOf(c);
      await c.store.agree(c.userId, TERMS_VERSION);
      return json({ ok: true });
    },
    "GET dreams": async (c) => json({ dreams: await c.store.listDreams(c.userId, LIMITS.dreams) }),
    "POST dreams": async (c) => {
      const na = await needAgreed(c);
      if (na !== null) return na;
      const p = NewDreamInput.safeParse(await readJson(c.req));
      if (!p.success) return bad("夢の形が違う");
      const denied = await guardWrite(c, p.data.body);
      if (denied !== null) return denied;
      if ((await c.store.countDreamsSince(c.userId, c.now - 3_600_000)) >= DREAMS_PER_HOUR)
        return json({ error: "少し時間をおいてから" }, 429);
      const id = randomId(16);
      const r = await c.store.addDream(c.userId, { id, ...p.data }, c.now);
      return r === "limit" ? bad(`夢は ${LIMITS.dreams} 件まで`) : json({ id }, 201);
    },
    "PATCH dreams/:id": async (c) => {
      const na = await needAgreed(c);
      if (na !== null) return na;
      const p = DreamPatchInput.safeParse(await readJson(c.req));
      if (!p.success) return bad("夢の形が違う");
      const denied = await guardWrite(c, p.data.body);
      if (denied !== null) return denied;
      return (await c.store.updateDream(c.userId, c.id, p.data, c.now)) ? json({ ok: true }) : notFound();
    },
    "DELETE dreams/:id": async (c) =>
      (await c.store.deleteDream(c.userId, c.id)) ? json({ ok: true }) : notFound(),
    // スタンプ: 公開の夢に、決まった 4 種類だけ。押すと付き、もう一度で外れる。1 時間に 120 回まで
    "POST dreams/:id/stamps": async (c) => {
      const na = await needAgreed(c);
      if (na !== null) return na;
      const p = StampInput.safeParse(await readJson(c.req));
      if (!p.success) return bad("スタンプの形が違う");
      const denied = await guardWrite(c, undefined);
      if (denied !== null) return denied;
      if ((await c.store.countActionsSince(c.userId, "stamp", c.now - 3_600_000)) >= STAMPS_PER_HOUR)
        return json({ error: "少し時間をおいてから" }, 429);
      await c.store.logAction(c.userId, "stamp", c.now);
      const r = await c.store.toggleStamp(c.userId, c.id, p.data.kind, c.now);
      return r === "missing" ? notFound() : json({ ok: true, on: r === "on" });
    },
    // 通報: 公開の夢だけ。LIMITS.reportsToHide 人で非表示。誰が通報したかは書いた人に出さない
    // 1 時間に REPORTS_PER_HOUR 回まで (一人で流れを一気に非表示にできないように)
    "POST dreams/:id/report": async (c) => {
      const na = await needAgreed(c);
      if (na !== null) return na;
      const limited = await throttle(c, "report", REPORTS_PER_HOUR);
      if (limited !== null) return limited;
      return (await c.store.report(c.userId, c.id, c.now)) ? json({ ok: true }) : notFound();
    },
    // ミュート: その夢を書いた人を、自分の流れから見えなくする。1 時間に MUTES_PER_HOUR 回、全部で LIMITS.mutes 人まで
    "POST dreams/:id/mute": async (c) => {
      const na = await needAgreed(c);
      if (na !== null) return na;
      const limited = await throttle(c, "mute", MUTES_PER_HOUR);
      if (limited !== null) return limited;
      const r = await c.store.mute(c.userId, c.id, c.now);
      if (r === "missing") return notFound();
      if (r === "limit") return bad(`ミュートは ${LIMITS.mutes} 人まで`);
      return r === "self" ? bad("自分はミュートできない") : json({ ok: true });
    },
    "GET mutes": async (c) => json({ mutes: await c.store.listMutes(c.userId) }),
    "DELETE mutes": async (c) => {
      const p = UnmuteInput.safeParse(await readJson(c.req));
      if (!p.success) return bad("ミュートの形が違う");
      await c.store.unmute(c.userId, p.data.handle);
      return json({ ok: true });
    },
    // 新着の流れ: 公開の夢だけ (持ち主の許可 2026-11-26)。before は正の整数 (ミリ秒) のときだけ使う
    "GET feed": async (c) => {
      const raw = new URL(c.req.url).searchParams.get("before");
      const before = raw !== null && /^[1-9]\d{0,15}$/.test(raw) ? Number(raw) : null;
      return json({ dreams: await c.store.listPublic(c.userId, LIMITS.feed, before) });
    },
    // 自分のユーザー名と夢 (非公開も) だけ。ほかの人の夢・スタンプを押した人・通報・ミュートは入れない
    "GET export": async (c) =>
      json({
        handle: (await profileOf(c)).handle,
        dreams: await c.store.listDreams(c.userId, LIMITS.dreams),
      }),
  } satisfies Record<string, Handler>),
);

/** /api/ の下の、ログインが要る道。path は "/api/" を外したもの (例: "dreams/abc")。 */
export async function handleApi(
  req: Request,
  path: string,
  store: Store,
  userId: string,
  now: number,
): Promise<Response> {
  const key = routeKey(req.method, path);
  if (key === null) return bad("ID の形が違う");
  const h = ROUTES.get(key);
  if (h === undefined) return notFound();
  return h({ req, id: path.split("/")[1] as string, store, userId, now });
}
