// 「日記」の画面。自分の夢を見た日ごとに新しい日から並べ、キーワードで探す。
import { useEffect, useEffectEvent, useState } from "react";
import { api, ApiError, type Dream, type Profile } from "./client";
import { AccountSheet } from "./Account";
import { EditSheet } from "./EditSheet";

/** "2026-11-26" → "11月26日" */
export function dayLabel(dreamtOn: string): string {
  const [, m, d] = dreamtOn.split("-");
  return `${Number(m)}月${Number(d)}日`;
}

/** 見た日の新しい順、同じ日は書いた時刻の新しい順に、日ごとにまとめる (サーバーの順に頼らない) */
export function byDay(dreams: readonly Dream[]): [string, Dream[]][] {
  const sorted = [...dreams].sort((a, b) =>
    a.dreamtOn === b.dreamtOn ? b.createdAt - a.createdAt : a.dreamtOn < b.dreamtOn ? 1 : -1,
  );
  const groups: [string, Dream[]][] = [];
  for (const d of sorted) {
    const last = groups[groups.length - 1];
    if (last && last[0] === d.dreamtOn) last[1].push(d);
    else groups.push([d.dreamtOn, [d]]);
  }
  return groups;
}

export function Diary({
  profile,
  onWrite,
  onOut,
  onProfile,
}: {
  profile: Profile | null;
  onWrite: () => void;
  onOut: () => void;
  onProfile: (p: Profile) => void;
}) {
  const [dreams, setDreams] = useState<Dream[] | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [editing, setEditing] = useState<Dream | null>(null);
  const [account, setAccount] = useState(false);
  const fail = useEffectEvent((e: unknown) => {
    if (e instanceof ApiError && e.status === 401) onOut();
    else setError(e instanceof Error ? e.message : "失敗した");
  });
  // 開いたとき・「もう一度読む」を押したとき・シートで直したり消したりしたときに読む。
  // Home は日記のタブのときだけ Diary を描くので、日記を開くたびに読み直し、書いたばかりの夢も先頭に出る (#155)
  useEffect(() => {
    api.dreams().then(setDreams, (e: unknown) => fail(e));
  }, [attempt]);
  const retry = () => {
    setError("");
    setAttempt((n) => n + 1);
  };
  const q = query.trim();
  const shown = (dreams ?? []).filter((d) => !q || d.body.includes(q));
  return (
    <section aria-label="日記" className="diary">
      <div className="sky">
        <span>わたしの夢 · {new Date().getMonth() + 1}月</span>
        {profile ? (
          <button type="button" aria-label="アカウント" className="me" onClick={() => setAccount(true)}>
            {profile.handle.slice(0, 1)}
          </button>
        ) : (
          <span />
        )}
      </div>
      {error ? (
        <>
          <p role="alert" className="notice">
            {error}
          </p>
          <button type="button" className="btn" onClick={retry}>
            もう一度読む
          </button>
        </>
      ) : dreams === null ? (
        <p className="empty">読み込み中</p>
      ) : dreams.length === 0 ? (
        <div className="empty">
          <p>まだ夢がありません</p>
          <button type="button" className="btn" onClick={onWrite}>
            夢を書く
          </button>
        </div>
      ) : (
        <>
          <div className="search">
            <input
              type="search"
              className="field"
              aria-label="探す"
              placeholder="探す"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query !== "" && (
              <button
                type="button"
                className="clear"
                aria-label="探す言葉を消す"
                onClick={() => setQuery("")}
              >
                ×
              </button>
            )}
          </div>
          {shown.length === 0 ? (
            <p className="empty">見つかりません</p>
          ) : (
            byDay(shown)
              .flatMap(([, list]) => list)
              .map((d) => (
                <button
                  key={d.id}
                  type="button"
                  data-dream={d.id}
                  className="item tap"
                  onClick={() => setEditing(d)}
                >
                  <div className="day">
                    <span>{dayLabel(d.dreamtOn)}</span>
                    {d.isPublic && <span className="badge">公開中</span>}
                  </div>
                  <div className="body">{d.body}</div>
                </button>
              ))
          )}
        </>
      )}
      {editing && (
        <EditSheet
          dream={editing}
          onClose={() => setEditing(null)}
          onSaved={() => setAttempt((n) => n + 1)}
        />
      )}
      {account && profile && (
        <AccountSheet
          profile={profile}
          onClose={() => setAccount(false)}
          onOut={onOut}
          onProfile={onProfile}
        />
      )}
    </section>
  );
}
