// ログインのあとの画面。下のタブ (書く・日記・みんなの夢) で切り替える。
import { useState } from "react";
import type { Profile } from "./client";
import { Diary } from "./Diary";
import { Feed } from "./Feed";
import { Write } from "./Write";

type Screen = "write" | "diary" | "feed";

const TABS: readonly [Screen, string][] = [
  ["write", "書く"],
  ["diary", "日記"],
  ["feed", "みんなの夢"],
];

export function Home({
  profile,
  onOut,
  onProfile,
}: {
  profile: Profile | null;
  onOut: () => void;
  onProfile: (p: Profile) => void;
}) {
  const [screen, setScreen] = useState<Screen>("write");
  return (
    <main>
      {/* 今のタブの画面だけを描く (隠して残さない)。日記はタブを開くたびに描き直され、一覧を読み直す (#155) */}
      {screen === "write" && <Write />}
      {screen === "diary" && (
        <Diary profile={profile} onWrite={() => setScreen("write")} onOut={onOut} onProfile={onProfile} />
      )}
      {screen === "feed" && <Feed onOut={onOut} me={profile?.handle ?? ""} />}
      <nav aria-label="画面" className="tabs">
        {TABS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-current={screen === id ? "page" : undefined}
            onClick={() => setScreen(id)}
          >
            <i aria-hidden="true" />
            {label}
          </button>
        ))}
      </nav>
    </main>
  );
}
