// 「夢をなおす」のシート。日記の夢を押すと下から出て、文の直し・公開範囲の切り替え・消すができる。
import { useRef, useState } from "react";
import { api, type Dream } from "./client";
import { Confirm } from "./Confirm";
import { findPersonalInfo } from "./pii";
import { useSheet } from "./useSheet";

export function EditSheet({
  dream,
  onClose,
  onSaved,
}: {
  dream: Dream;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [text, setText] = useState(dream.body);
  const [isPublic, setPublic] = useState(dream.isPublic);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useSheet(ref, onClose);
  const failed = (e: unknown) => {
    setError(e instanceof Error ? e.message : "失敗した");
    setBusy(false);
  };
  const done = () => {
    onSaved();
    onClose();
  };
  const save = () => {
    const body = text.trim();
    if (!body || busy) return;
    const kind = findPersonalInfo(body);
    if (kind) {
      setError(`個人が分かること (${kind}) は書けません`);
      return;
    }
    setError("");
    setBusy(true);
    api.updateDream(dream.id, { body, isPublic }).then(done, failed);
  };
  // 確かめはアプリのシート (Confirm) で聞く。押しただけでは消さない
  const ask = () => {
    if (!busy) setAsking(true);
  };
  const remove = () => {
    setError("");
    setBusy(true);
    api.deleteDream(dream.id).then(done, failed);
  };
  return (
    <>
      <div
        className="veil"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div
          ref={ref}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label="夢をなおす"
          className="sheet"
        >
          <div className="grab" aria-hidden="true" />
          <div className="day">{Number(dream.dreamtOn.split("-")[2])}日の夢</div>
          <textarea
            className="well"
            aria-label="夢"
            maxLength={500}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <div role="group" aria-label="公開範囲" className="toggle">
            <button type="button" aria-pressed={!isPublic} onClick={() => setPublic(false)}>
              自分だけ
            </button>
            <button type="button" aria-pressed={isPublic} onClick={() => setPublic(true)}>
              みんなに公開
            </button>
          </div>
          {error && (
            <p role="alert" className="notice">
              {error}
            </p>
          )}
          <div className="acts">
            <button type="button" className="btn-sub" onClick={onClose}>
              やめる
            </button>
            <button type="button" className="btn" disabled={busy} onClick={save}>
              保存
            </button>
          </div>
          <button type="button" className="danger" disabled={busy} onClick={ask}>
            この夢を消す
          </button>
        </div>
      </div>
      {asking && (
        <Confirm
          title="この夢を消しますか"
          text="もとに戻せません"
          action="消す"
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
