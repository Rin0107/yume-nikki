// 「みんなの夢」の画面。公開された夢の新着の流れ。夢の文が主役。
import { useEffect, useEffectEvent, useState } from "react";
import { api, ApiError, type PublicDream } from "./client";
import { regionById } from "./regions";
import { STAMPS, type StampKind } from "./stamps";
import { sky } from "./sun";
import { relativeTime } from "./time";

export function Feed({ onOut }: { onOut: () => void }) {
  const [dreams, setDreams] = useState<PublicDream[] | null>(null);
  const [error, setError] = useState("");
  const fail = useEffectEvent((e: unknown) => {
    if (e instanceof ApiError && e.status === 401) onOut();
    else setError(e instanceof Error ? e.message : "失敗した");
  });
  // 開いたときに読む
  useEffect(() => {
    api.feed().then(setDreams, (e: unknown) => fail(e));
  }, []);
  // 開いた時刻で「何分前」を数える (描くたびに時計を読まない)
  const [now] = useState(() => Date.now());
  return (
    <section aria-label="みんなの夢">
      <div className="sky">
        <span>みんなの夢</span>
        <span>{sky(now, regionById("tokyo")) === "dawn" ? "朝" : "夜"}</span>
      </div>
      {error ? (
        <p role="alert" className="notice">
          {error}
        </p>
      ) : dreams === null ? (
        <p className="empty">読み込み中</p>
      ) : dreams.length === 0 ? (
        <div className="empty">
          <p>まだ公開された夢はありません</p>
          <p>まだ誰も公開していません。書く で「みんなに公開」を選ぶと、ここに流れます</p>
        </div>
      ) : (
        dreams.map((d) => (
          <article key={d.id} className="item" data-dream={d.id}>
            <div className="meta">
              <span className="who">
                {d.handle} · {relativeTime(d.createdAt, now)}
              </span>
            </div>
            <p>{d.body}</p>
            <Stamps
              dream={d}
              onChange={(next) => setDreams((all) => all?.map((x) => (x.id === next.id ? next : x)) ?? all)}
            />
          </article>
        ))
      )}
    </section>
  );
}

/** 夢の下のスタンプ。押された絵文字と数の丸 (言葉は title と読み上げだけ) と、「＋」で開く 4 つの棚。 */
function Stamps({ dream, onChange }: { dream: PublicDream; onChange: (d: PublicDream) => void }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const press = (kind: StampKind) => {
    if (busy) return;
    setOpen(false);
    setError("");
    setBusy(true);
    api.stamp(dream.id, kind).then(
      (on) => {
        const n = (dream.stamps[kind] ?? 0) + (on ? 1 : -1);
        const mine = dream.mine.filter((k) => k !== kind);
        onChange({
          ...dream,
          stamps: { ...dream.stamps, [kind]: Math.max(0, n) },
          mine: on ? [...mine, kind] : mine,
        });
        setBusy(false);
      },
      (e: unknown) => {
        setError(e instanceof Error ? e.message : "失敗した");
        setBusy(false);
      },
    );
  };
  return (
    <>
      <div className="stamps">
        {STAMPS.filter((s) => (dream.stamps[s.kind] ?? 0) > 0).map((s) => {
          const n = dream.stamps[s.kind] ?? 0;
          return (
            <button
              key={s.kind}
              type="button"
              data-stamp={s.kind}
              title={s.label}
              aria-label={`${s.label} ${n}`}
              aria-pressed={dream.mine.includes(s.kind)}
              onClick={() => press(s.kind)}
            >
              {s.emoji} {n}
            </button>
          );
        })}
        <button type="button" aria-label="スタンプ" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          ＋
        </button>
      </div>
      {open && (
        <div role="group" aria-label="スタンプを選ぶ" className="shelf">
          {STAMPS.map((s) => (
            <button
              key={s.kind}
              type="button"
              aria-label={s.label}
              title={s.label}
              onClick={() => press(s.kind)}
            >
              {s.emoji}
            </button>
          ))}
        </div>
      )}
      {error && (
        <p role="alert" className="notice">
          {error}
        </p>
      )}
    </>
  );
}
