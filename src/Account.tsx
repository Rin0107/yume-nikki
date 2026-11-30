// アカウントのシート。日記の右上の丸 (ユーザー名の頭の字) から開く。言葉は一般的な名前だけ (補足の説明文は置かない)。
import { api, type Profile } from "./client";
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
  const logout = () => api.logout().then(onOut, onOut);
  const remove = () => {
    if (confirm("アカウントと夢を全部消します。もとに戻せません")) api.deleteAccount().then(onOut, onOut);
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
        <LegalLinks />
        <button type="button" className="btn-sub" onClick={onClose}>
          閉じる
        </button>
      </div>
    </div>
  );
}
