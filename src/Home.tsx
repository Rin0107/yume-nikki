// ログインのあとの画面。下のタブ (書く・日記・みんなの夢) で切り替える。
import { useState } from "react";
import { api, type Profile } from "./client";
import { Diary } from "./Diary";
import { Feed } from "./Feed";
import { Write } from "./Write";

type Screen = "write" | "diary" | "feed";

const TABS: readonly [Screen, string][] = [
  ["write", "書く"],
  ["diary", "日記"],
  ["feed", "みんなの夢"],
];

export function Home({ profile, onOut }: { profile: Profile | null; onOut: () => void }) {
  const [screen, setScreen] = useState<Screen>("write");
  return (
    <main>
      {/* 仮の置き場 (アカウントのシートの task が移す) */}
      <div
        role="group"
        aria-label={profile ? `${profile.handle} のアカウント` : "アカウント"}
        className="links"
      >
        <a className="btn-sub" href="/api/export" download="yume-nikki.json">
          データを書き出す
        </a>
        <button type="button" className="btn-sub" onClick={() => api.logout().then(onOut, onOut)}>
          ログアウト
        </button>
        <button
          type="button"
          className="btn-sub danger"
          onClick={() => {
            if (confirm("アカウントと全データを消します。よろしいですか?"))
              api.deleteAccount().then(onOut, onOut);
          }}
        >
          アカウントと全データを消す
        </button>
      </div>
      {/* 今のタブの画面だけを描く (隠して残さない)。日記はタブを開くたびに描き直され、一覧を読み直す (#155) */}
      {screen === "write" && <Write />}
      {screen === "diary" && <Diary profile={profile} onWrite={() => setScreen("write")} onOut={onOut} />}
      {screen === "feed" && <Feed onOut={onOut} />}
      <nav aria-label="画面" className="tabs">
        {TABS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-current={screen === id ? "page" : undefined}
            onClick={() => setScreen(id)}
          >
            {label}
          </button>
        ))}
      </nav>
    </main>
  );
}
