// サーバー (/api/) との通信。答えは zod で検査してから使う。
// ログイン (src/google.ts) のあとは Cookie (HttpOnly) が自動で付くので、ここでは何も持たない。
import { z } from "zod";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const ErrorBody = z.object({ error: z.string() });

export async function call<T>(
  path: string,
  schema: z.ZodType<T>,
  init?: { method?: string; body?: unknown },
): Promise<T> {
  const res = await fetch(`/api/${path}`, {
    method: init?.method ?? "GET",
    credentials: "same-origin",
    headers: init?.body === undefined ? {} : { "Content-Type": "application/json" },
    body: init?.body === undefined ? undefined : JSON.stringify(init.body),
  });
  // 答えが JSON でなければ (Worker の外の失敗など)、状態の番号だけを伝える
  const body: unknown = await res.json().catch(() => ({ error: `失敗した (${res.status})` }));
  if (!res.ok) {
    const e = ErrorBody.safeParse(body);
    throw new ApiError(res.status, e.success ? e.data.error : "答えの形が違う");
  }
  return schema.parse(body);
}

export const DreamSchema = z.object({
  id: z.string(),
  body: z.string(),
  dreamtOn: z.string(),
  isPublic: z.boolean(),
  createdAt: z.number(),
  updatedAt: z.number(),
});
export type Dream = z.infer<typeof DreamSchema>;

/** 流れに出る公開の夢。余計な欄 (利用者 ID など) は落とす (strict にしない)。 */
export const PublicDreamSchema = z.object({
  id: z.string(),
  body: z.string(),
  dreamtOn: z.string(),
  handle: z.string(),
  createdAt: z.number(),
  stamps: z.record(z.string(), z.number()),
  mine: z.array(z.string()),
});
export type PublicDream = z.infer<typeof PublicDreamSchema>;

export const ProfileSchema = z.object({
  handle: z.string(),
  agreedVersion: z.number(),
  termsVersion: z.number(),
});
export type Profile = z.infer<typeof ProfileSchema>;

const Ok = z.object({ ok: z.literal(true) });
const Created = z.object({ id: z.string() });
const dreamPath = (id: string) => `dreams/${encodeURIComponent(id)}`;

export const api = {
  me: () => call("me", z.object({ signedIn: z.boolean() })),
  /** Google がつながっているか (パスキーのころの人は false) */
  googleLinked: () => call("auth/google", z.object({ linked: z.boolean() })).then((r) => r.linked),
  logout: () => call("auth/logout", Ok, { method: "POST" }),
  deleteAccount: () => call("account", Ok, { method: "DELETE" }),
  profile: () => call("profile", ProfileSchema),
  agree: (version: number) => call("agree", Ok, { method: "POST", body: { version } }),
  setHandle: (handle: string) => call("profile", Ok, { method: "PATCH", body: { handle } }),
  dreams: async () => (await call("dreams", z.object({ dreams: z.array(DreamSchema) }))).dreams,
  addDream: (d: { body: string; dreamtOn: string; isPublic: boolean }) =>
    call("dreams", Created, { method: "POST", body: d }),
  updateDream: (id: string, p: { body?: string; isPublic?: boolean }) =>
    call(dreamPath(id), Ok, { method: "PATCH", body: p }),
  deleteDream: (id: string) => call(dreamPath(id), Ok, { method: "DELETE" }),
  feed: async (before?: number) =>
    (
      await call(
        before === undefined ? "feed" : `feed?before=${before}`,
        z.object({ dreams: z.array(PublicDreamSchema) }),
      )
    ).dreams,
  stamp: async (id: string, kind: string) =>
    (
      await call(`${dreamPath(id)}/stamps`, z.object({ ok: z.literal(true), on: z.boolean() }), {
        method: "POST",
        body: { kind },
      })
    ).on,
  report: (id: string) => call(`${dreamPath(id)}/report`, Ok, { method: "POST" }),
  mute: (id: string) => call(`${dreamPath(id)}/mute`, Ok, { method: "POST" }),
  mutes: async () =>
    (await call("mutes", z.object({ mutes: z.array(z.object({ handle: z.string() })) }))).mutes,
  unmute: (handle: string) => call("mutes", Ok, { method: "DELETE", body: { handle } }),
};
