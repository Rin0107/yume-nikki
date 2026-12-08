// 「みんなの夢」の画面。公開された夢の新着の流れ。夢の文が主役。
import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { api, ApiError, type PublicDream } from "./client";
import { loadRegion } from "./Account";
import { Confirm } from "./Confirm";
import { regionById } from "./regions";
import { samplesFor } from "./samples";
import { STAMPS, type StampKind } from "./stamps";
import { sky } from "./sun";
import { relativeTime } from "./time";
import { useSheet } from "./useSheet";

/** サーバーが 1 回に返す夢の数 (LIMITS.feed)。これだけ返ってきたら、続きがあるかもしれない */
const PAGE = 50;

export function Feed({ onOut, me }: { onOut: () => void; me: string }) {
  const [dreams, setDreams] = useState<PublicDream[] | null>(null);
  const [error, setError] = useState("");
  const fail = useEffectEvent((e: unknown) => {
    if (e instanceof ApiError && e.status === 401) onOut();
    else setError(e instanceof Error ? e.message : "失敗した");
  });
  // 開いたときと、ミュートしたあとに読む。Home は今のタブだけを描くので、みんなの夢を開くたびにこの画面は作り直され、
  // 公開したばかりの夢も先頭に出る。「もっと見る」で足した分も捨てて、最初の 50 件から読み直す
  const [load, setLoad] = useState(0);
  const [more, setMore] = useState(false);
  useEffect(() => {
    api.feed().then(
      (list) => {
        setDreams(list);
        setMore(list.length === PAGE);
      },
      (e: unknown) => fail(e),
    );
  }, [load]);
  // 「もっと見る」: 今出ている最後の夢より前を読んで下に足す。失敗しても一覧はそのまま
  const [busy, setBusy] = useState(false);
  const [moreError, setMoreError] = useState("");
  const readMore = () => {
    const last = dreams?.at(-1);
    if (busy || !last) return;
    setMoreError("");
    setBusy(true);
    api.feed(last.createdAt).then(
      (next) => {
        setDreams((all) => {
          const have = new Set(all?.map((x) => x.id));
          return [...(all ?? []), ...next.filter((x) => !have.has(x.id))];
        });
        setMore(next.length >= PAGE);
        setBusy(false);
      },
      (e: unknown) => {
        setBusy(false);
        if (e instanceof ApiError && e.status === 401) onOut();
        else setMoreError(e instanceof Error ? e.message : "失敗した");
      },
    );
  };
  // 開いた時刻で「何分前」を数える (描くたびに時計を読まない)
  const [now] = useState(() => Date.now());
  // 「その他」を開いている夢 (一度に 1 つだけ)
  const [menu, setMenu] = useState<string | null>(null);
  // シートの Esc の見張りを描くたびに付け直さない (焦点が確かめのシートから戻されない)
  const closeMenu = useCallback(() => setMenu(null), []);
  const reported = (id: string) => {
    setMenu(null);
    setDreams((all) => all?.filter((x) => x.id !== id) ?? all);
  };
  const muted = () => {
    setMenu(null);
    setLoad((n) => n + 1);
  };
  // 公開の夢が少ない (続きがなく 10 件より少ない) ときは、本物の下にアプリが用意した見本を並べる
  const showSamples = !error && dreams !== null && !more && dreams.length < 10;
  const [samples, setSamples] = useState<PublicDream[]>(() => samplesFor(new Date()));
  return (
    <section aria-label="みんなの夢" className="feed">
      <div className="sky">
        <span>みんなの夢</span>
        <span className="sun">
          <i aria-hidden="true" />
          {sky(now, regionById(loadRegion())) === "dawn" ? "朝" : "夜"}
        </span>
      </div>
      {error ? (
        <p role="alert" className="notice">
          {error}
        </p>
      ) : dreams === null ? (
        <p className="empty">読み込み中</p>
      ) : (
        dreams.map((d) => {
          // 自分の夢 (ユーザー名は一意) には「その他」(通報・ミュート) を出さない
          const own = me !== "" && d.handle === me;
          return (
            <article key={d.id} className="item" data-dream={d.id}>
              <div className="meta">
                <span className="who">
                  {d.handle} · {relativeTime(d.createdAt, now)}
                </span>
                {!own && (
                  <button
                    type="button"
                    aria-label="その他"
                    aria-expanded={menu === d.id}
                    onClick={() => setMenu((m) => (m === d.id ? null : d.id))}
                  >
                    …
                  </button>
                )}
              </div>
              <p>{d.body}</p>
              <Stamps
                dream={d}
                onChange={(next) => setDreams((all) => all?.map((x) => (x.id === next.id ? next : x)) ?? all)}
              />
              {!own && menu === d.id && (
                <More id={d.id} onClose={closeMenu} onReported={() => reported(d.id)} onMuted={muted} />
              )}
            </article>
          );
        })
      )}
      {showSamples &&
        samples.map((d) => (
          <article key={d.id} className="item" data-sample={d.id}>
            <div className="meta">
              <span className="who">{d.handle}</span>
              <span className="badge sample">見本</span>
            </div>
            <p>{d.body}</p>
            <Stamps
              dream={d}
              local
              onChange={(next) => setSamples((all) => all.map((x) => (x.id === next.id ? next : x)))}
            />
          </article>
        ))}
      {!error && more && (
        <button type="button" className="btn-sub" disabled={busy} onClick={readMore}>
          もっと見る
        </button>
      )}
      {moreError && (
        <p role="alert" className="notice">
          {moreError}
        </p>
      )}
    </section>
  );
}

/** 「その他」のシート。荒らし対策 (通報する・この人をミュート)。確かめてから送る。 */
function More({
  id,
  onClose,
  onReported,
  onMuted,
}: {
  id: string;
  onClose: () => void;
  onReported: () => void;
  onMuted: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useSheet(ref, onClose);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // 確かめはアプリのシート (Confirm) で聞く。押しただけでは送らない
  const [asking, setAsking] = useState<"report" | "mute" | null>(null);
  const send = (run: (id: string) => Promise<unknown>, done: () => void) => {
    setAsking(null);
    if (busy) return;
    setError("");
    setBusy(true);
    run(id).then(done, (e: unknown) => {
      setError(e instanceof Error ? e.message : "失敗した");
      setBusy(false);
    });
  };
  return (
    <div className="veil" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label="その他" className="sheet">
        <div className="grab" aria-hidden="true" />
        <div className="rows">
          <button type="button" className="danger" onClick={() => setAsking("report")}>
            通報する
          </button>
          <button type="button" onClick={() => setAsking("mute")}>
            この人をミュート
          </button>
        </div>
        {error && (
          <p role="alert" className="notice">
            {error}
          </p>
        )}
        <button type="button" className="btn-sub" onClick={onClose}>
          閉じる
        </button>
        {asking === "report" && (
          <Confirm
            title="この夢を通報しますか"
            text="不快な内容や個人が分かることが書かれていたら通報してください"
            action="通報する"
            onYes={() => send(api.report, onReported)}
            onNo={() => setAsking(null)}
          />
        )}
        {asking === "mute" && (
          <Confirm
            title="この人をミュートしますか"
            text="この人の夢が、あなたの流れに出なくなります"
            action="ミュートする"
            onYes={() => send(api.mute, onMuted)}
            onNo={() => setAsking(null)}
          />
        )}
      </div>
    </div>
  );
}

/** 夢の下のスタンプ。押された絵文字と数の丸 (言葉は title と読み上げだけ) と、「＋」で開く 4 つの棚。 */
// local: 見本の夢。サーバーにないので送らず、画面の中だけで数える
function Stamps({
  dream,
  onChange,
  local,
}: {
  dream: PublicDream;
  onChange: (d: PublicDream) => void;
  local?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [popped, setPopped] = useState<StampKind | null>(null);
  const apply = (kind: StampKind, on: boolean) => {
    setPopped(on ? kind : null);
    const n = (dream.stamps[kind] ?? 0) + (on ? 1 : -1);
    const mine = dream.mine.filter((k) => k !== kind);
    onChange({
      ...dream,
      stamps: { ...dream.stamps, [kind]: Math.max(0, n) },
      mine: on ? [...mine, kind] : mine,
    });
  };
  const press = (kind: StampKind) => {
    if (busy) return;
    setOpen(false);
    setError("");
    if (local) {
      apply(kind, !dream.mine.includes(kind));
      return;
    }
    setBusy(true);
    api.stamp(dream.id, kind).then(
      (on) => {
        apply(kind, on);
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
              className={popped === s.kind ? "pop" : undefined}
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
              aria-pressed={dream.mine.includes(s.kind)}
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
