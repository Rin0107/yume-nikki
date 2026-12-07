// アカウントのシート。日記の右上の丸 (ユーザー名の頭の字) から開く。言葉は一般的な名前だけ (補足の説明文は置かない)。
import { useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { api, ApiError, type Profile } from "./client";
import { Confirm } from "./Confirm";
import { LegalLinks } from "./Legal";
import { REGIONS } from "./regions";
import { load, save } from "./storage";
import { useSheet } from "./useSheet";

/** 地域 (日の出の計算のため)。端末の中だけに置き、サーバーには送らない (DATA.md) */
export const loadRegion = () => load("region", z.string(), "tokyo");
/** 地域を変えたときに window に流す知らせ。App の useSky が空の色を計算し直す */
export const REGION_CHANGED = "yume-nikki:region";

export function AccountSheet({
  profile,
  onClose,
  onOut,
  onProfile,
}: {
  profile: Profile;
  onClose: () => void;
  onOut: () => void;
  onProfile: (p: Profile) => void;
}) {
  const [error, setError] = useState(false);
  const [region, setRegion] = useState(loadRegion);
  const ref = useRef<HTMLDivElement>(null);
  useSheet(ref, onClose);
  const changeRegion = (id: string) => {
    setRegion(id);
    save("region", id);
    window.dispatchEvent(new Event(REGION_CHANGED));
  };
  const logout = () => api.logout().then(onOut, onOut);
  // 削除の失敗は握りつぶさない (消えたと思わせない)。ログインが切れていたとき (401) だけ、はじめの画面に戻る
  // 確かめはアプリのシート (Confirm) で聞く。押しただけでは消さない
  const [asking, setAsking] = useState(false);
  const remove = () => {
    setError(false);
    api.deleteAccount().then(onOut, (e: unknown) => {
      if (e instanceof ApiError && e.status === 401) onOut();
      else setError(true);
    });
  };
  return (
    <>
      {/* 幕を押せば閉じる (シートの中を押したときは閉じない)。キーボードでは Esc か「閉じる」 */}
      <div className="veil" onClick={(e) => e.target === e.currentTarget && onClose()}>
        <div
          ref={ref}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label="アカウント"
          className="sheet"
        >
          <div className="grab" aria-hidden="true" />
          <div className="who">
            <span className="me" aria-hidden="true">
              {profile.handle.slice(0, 1)}
            </span>
            <Handle profile={profile} onProfile={onProfile} />
          </div>
          <div className="rows">
            <label>
              地域
              <select
                aria-label="地域"
                className="field"
                value={region}
                onChange={(e) => changeRegion(e.target.value)}
              >
                {REGIONS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </label>
            <a href="/api/export" download="yume-nikki.json">
              データをダウンロード
            </a>
            <div className="row">
              パスキー<span>登録済み</span>
            </div>
            {/* ミュートしたユーザーの一覧は次の task */}
            <button type="button">ミュートしたユーザー</button>
            <button type="button" onClick={logout}>
              ログアウト
            </button>
            <button type="button" className="danger" onClick={() => setAsking(true)}>
              アカウントを削除
            </button>
          </div>
          {error && (
            <span role="alert" className="notice">
              削除できませんでした
            </span>
          )}
          <LegalLinks />
          <button type="button" className="btn-sub" onClick={onClose}>
            閉じる
          </button>
        </div>
      </div>
      {asking && (
        <Confirm
          title="アカウントを削除しますか"
          text="夢も全部消えます。もとに戻せません"
          action="削除する"
          onYes={() => {
            setAsking(false);
            remove();
          }}
          onNo={() => setAsking(false)}
        />
      )}
    </>
  );
}

/** ユーザー名。押すとその場で入力欄になり、送信で保存する。断られたら理由を出して入力欄のまま */
function Handle({ profile, onProfile }: { profile: Profile; onProfile: (p: Profile) => void }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(profile.handle);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (!editing)
    return (
      <button
        type="button"
        aria-label="ユーザー名を変える"
        className="name"
        onClick={() => {
          setValue(profile.handle);
          setError("");
          setEditing(true);
        }}
      >
        <span>{profile.handle}</span>
      </button>
    );
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    api
      .setHandle(value.trim())
      .then(() => api.profile())
      .then(
        (p) => {
          onProfile(p);
          setEditing(false);
          setBusy(false);
        },
        (err: unknown) => {
          setError(err instanceof Error ? err.message : "失敗した");
          setBusy(false);
        },
      );
  };
  return (
    <form className="name" onSubmit={save}>
      <input
        className="field"
        aria-label="ユーザー名"
        maxLength={20}
        // シートの中で押したその場で書けるように (持ち主の指定: タップしてその場で変える)
        autoFocus
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <button type="submit" className="btn" disabled={busy}>
        保存
      </button>
      {error && (
        <span role="alert" className="notice">
          {error}
        </span>
      )}
    </form>
  );
}
