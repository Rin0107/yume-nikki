// 利用規約とプライバシーポリシー (持ち主の最重要の指定: 画面からいつでも読める)。
import { useEffect, useRef, useState, type ReactNode } from "react";

type Doc = "利用規約" | "プライバシーポリシー";

function Terms() {
  return (
    <>
      <h3>書いてはいけないこと</h3>
      <ul>
        <li>
          自分や他人の名前・住所・電話番号・メールアドレス・学校や勤め先・SNS の ID など、個人が分かること
        </li>
        <li>誹謗中傷</li>
        <li>違法な内容</li>
        <li>宣伝</li>
      </ul>
      <h3>運営ができること</h3>
      <ul>
        <li>投稿の非表示・削除</li>
        <li>利用の停止</li>
      </ul>
      <h3>免責</h3>
      <ul>
        <li>夢の内容はそれぞれの人のものです。</li>
        <li>サービスは予告なく止まることがあります。</li>
      </ul>
      <h3>使える年齢</h3>
      <ul>
        <li>18 歳以上の人が使えます。</li>
      </ul>
      <h3>規約を変えるとき</h3>
      <ul>
        <li>アプリを開いたときに知らせ、もう一度同意をもらいます。</li>
      </ul>
    </>
  );
}

function Privacy() {
  return (
    <>
      <h3>集めるもの</h3>
      <ul>
        <li>ランダムな利用者 ID</li>
        <li>Google のアカウントの番号の指紋 (元に戻せない形。メールアドレス・名前・写真は受け取らない)</li>
        <li>ランダムなユーザー名</li>
        <li>夢の本文と日付・公開か</li>
        <li>スタンプ・通報・ミュート</li>
        <li>同意した規約の版</li>
      </ul>
      <h3>集めないもの</h3>
      <ul>
        <li>名前・メールアドレス・電話番号・住所・IP アドレス・位置・端末の情報</li>
      </ul>
      <h3>使い道</h3>
      <ul>
        <li>夢日記と新着の流れを動かすためだけに使います。</li>
      </ul>
      <h3>置く場所</h3>
      <ul>
        <li>Cloudflare</li>
      </ul>
      <h3>残す期間</h3>
      <ul>
        <li>自分で消すまで残します。消すとすぐ消えます。</li>
        <li>アカウントを削除すると全部消えます。</li>
      </ul>
      <h3>第三者</h3>
      <ul>
        <li>第三者に渡しません。</li>
      </ul>
      <h3>問い合わせ</h3>
      <ul>
        <li>アプリの中の問い合わせフォームから。用意ができるまでは、公開の夢の「通報」を使ってください。</li>
      </ul>
    </>
  );
}

function Sheet({ title, onClose, children }: { title: Doc; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  // 開いたら焦点をシートの中へ。Esc で閉じ、閉じたら押したボタンへ焦点を戻す
  useEffect(() => {
    const sheet = ref.current;
    const active = document.activeElement;
    // 押してもボタンに焦点が移らない端末 (Safari など) では、題と同じ名前のボタンへ戻す
    const back =
      active instanceof HTMLElement && active !== document.body
        ? active
        : Array.from(sheet?.parentElement?.previousElementSibling?.querySelectorAll("button") ?? []).find(
            (b) => b.textContent === title,
          );
    sheet?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      back?.focus();
    };
  }, [title, onClose]);
  return (
    // 幕を押せば閉じる (シートの中を押したときは閉じない)。キーボードでは Esc か「閉じる」
    <div className="veil" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="sheet">
        <div className="grab" aria-hidden="true" />
        <h2>{title}</h2>
        {children}
        <button type="button" className="btn-sub" onClick={onClose}>
          閉じる
        </button>
      </div>
    </div>
  );
}

export function LegalLinks() {
  const [open, setOpen] = useState<Doc | null>(null);
  const close = () => setOpen(null);
  return (
    <>
      <div className="links">
        <button type="button" className="btn-sub" onClick={() => setOpen("利用規約")}>
          利用規約
        </button>
        <button type="button" className="btn-sub" onClick={() => setOpen("プライバシーポリシー")}>
          プライバシーポリシー
        </button>
      </div>
      {open && (
        <Sheet title={open} onClose={close}>
          {open === "利用規約" ? <Terms /> : <Privacy />}
        </Sheet>
      )}
    </>
  );
}
