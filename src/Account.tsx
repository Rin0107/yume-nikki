// アカウントのシート。日記の右上の丸 (ユーザー名の頭の字) から開く。言葉は一般的な名前だけ (補足の説明文は置かない)。
import { useState } from "react";
import { api, ApiError, type Profile } from "./client";
import { LegalLinks } from "./Legal";

export function AccountSheet({
  profile,
  onClose,
  onOut,
}: {
  profile: Profile;
  onClose: () => void;
  onOut: () => void;
}) {
  const [error, setError] = useState(false);
  const logout = () => api.logout().then(onOut, onOut);
  // 削除の失敗は握りつぶさない (消えたと思わせない)。ログインが切れていたとき (401) だけ、はじめの画面に戻る
  const remove = () => {
    if (!confirm("アカウントと夢を全部消します。もとに戻せません")) return;
    setError(false);
    api.deleteAccount().then(onOut, (e: unknown) => {
      if (e instanceof ApiError && e.status === 401) onOut();
      else setError(true);
    });
  };
  return (
    // 幕を押せば閉じる (シートの中を押したときは閉じない)。キーボードでは「閉じる」を使う
    <div className="veil" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="アカウント" className="sheet">
        <div className="grab" aria-hidden="true" />
        <span>{profile.handle}</span>
        <div className="rows">
          <a href="/api/export" download="yume-nikki.json">
            データをダウンロード
          </a>
          {/* ミュートしたユーザーの一覧は次の task */}
          <button type="button">ミュートしたユーザー</button>
          <button type="button" onClick={logout}>
            ログアウト
          </button>
          <button type="button" className="danger" onClick={remove}>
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
  );
}
