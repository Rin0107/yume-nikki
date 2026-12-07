// 確かめのシート。消すなど、もとに戻せない操作の前に出す (ブラウザの confirm() は使わない)。
// 幕を押すか「やめる」で閉じる。主の操作は .btn.danger
export function Confirm({
  title,
  text,
  action,
  onYes,
  onNo,
}: {
  title: string;
  text?: string;
  action: string;
  onYes: () => void;
  onNo: () => void;
}) {
  return (
    <div className="veil confirm" onClick={(e) => e.target === e.currentTarget && onNo()}>
      <div role="alertdialog" aria-modal="true" aria-label={title} className="sheet">
        <div className="grab" aria-hidden="true" />
        <h2>{title}</h2>
        {text && <p>{text}</p>}
        <button type="button" className="btn danger" onClick={onYes}>
          {action}
        </button>
        <button type="button" className="btn-sub" onClick={onNo}>
          やめる
        </button>
      </div>
    </div>
  );
}
