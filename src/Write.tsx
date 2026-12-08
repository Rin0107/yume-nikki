// 「書く」の画面。起き抜けに最短で残す (開いてすぐ入力欄、断片の一言で保存)。
import { useState } from "react";
import { today } from "./App";
import { api } from "./client";
import { findPersonalInfo } from "./pii";
import { loadRegion } from "./Account";
import { regionById, type Region } from "./regions";
import { sunTimes } from "./sun";

const JST_MS = 9 * 3_600_000;
const WEEK = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

/** 上の段の文字。日付「11.26 THU」と、日の出の前と日の入りのあとは次の日の出「日の出 6:31」、そのあいだは「おはよう · 日の出 6:31」 */
export function skyLine(now = new Date(), region: Region = regionById(loadRegion())): [string, string] {
  const date = `${now.getMonth() + 1}.${String(now.getDate()).padStart(2, "0")} ${WEEK[now.getDay()]}`;
  // 日の出は日本時間の日付で計算する (端末の時間帯によらない)
  const day = new Date(now.getTime() + JST_MS).toISOString().slice(0, 10);
  const { rise, set } = sunTimes(day, region.lat, region.lon);
  const t = now.getTime();
  const label = (r: number) => {
    const j = new Date(r + JST_MS);
    return `日の出 ${j.getUTCHours()}:${String(j.getUTCMinutes()).padStart(2, "0")}`;
  };
  if (t < rise) return [date, label(rise)];
  if (t < set) return [date, `おはよう · ${label(rise)}`];
  // 日の入りのあとは明日 (日本時間の翌日) の日の出。おはよう は付けない
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  const next = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
  return [date, label(sunTimes(next, region.lat, region.lon).rise)];
}

export function Write() {
  const [text, setText] = useState("");
  const [isPublic, setPublic] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);
  const [date, sun] = skyLine();
  const send = () => {
    const body = text.trim();
    if (!body || busy) return;
    setDone("");
    const kind = findPersonalInfo(body);
    if (kind) {
      setError(`個人が分かること (${kind}) は書けません`);
      return;
    }
    setError("");
    setBusy(true);
    api.addDream({ body, dreamtOn: today(), isPublic }).then(
      () => {
        setText("");
        setDone(isPublic ? "残して公開しました" : "日記に残しました");
        setBusy(false);
      },
      (e: unknown) => {
        setDone("");
        setError(e instanceof Error ? e.message : "失敗した");
        setBusy(false);
      },
    );
  };
  return (
    <section aria-label="書く" className="write">
      <div className="sky">
        <span>{date}</span>
        <span className="sun">
          <i aria-hidden="true" />
          {sun}
        </span>
      </div>
      <h2 className="big">
        どんな夢を
        <br />
        見ていましたか
      </h2>
      <textarea
        className="well"
        aria-label="夢"
        placeholder="覚えているところだけで大丈夫"
        autoFocus
        maxLength={500}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setError("");
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            send();
          }
        }}
      />
      <div role="group" aria-label="公開範囲" className="toggle">
        <button
          type="button"
          aria-pressed={!isPublic}
          onClick={() => {
            setPublic(false);
            setError("");
          }}
        >
          自分だけ
        </button>
        <button
          type="button"
          aria-pressed={isPublic}
          onClick={() => {
            setPublic(true);
            setError("");
          }}
        >
          みんなに公開
        </button>
      </div>
      <button type="button" className="btn" disabled={busy || !text.trim()} onClick={send}>
        {isPublic ? "残して公開する" : "日記に残す"}
      </button>
      {error && (
        <p role="alert" className="notice">
          {error}
        </p>
      )}
      {done && (
        <p role="status" className="notice">
          {done}
        </p>
      )}
    </section>
  );
}
