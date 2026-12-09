// 最小の画面 (雛形)。見た目は docs/design-system.md を決めてから作り直す。
import { useEffect, useState } from "react";
import { loadRegion, REGION_CHANGED } from "./Account";
import { api, type Profile } from "./client";
import { Home } from "./Home";
import { finishGoogle, startGoogle } from "./google";
import { LegalLinks } from "./Legal";
import { regionById } from "./regions";
import { sky } from "./sun";

const THEME_COLOR = { night: "#11131F", dawn: "#262946" } as const;

/** 夜と夜明けの空の色。<html data-sky> と theme-color を、地域の日の出・日の入りで決める。1 分ごとと、地域を変えたときに計算し直す */
function useSky() {
  useEffect(() => {
    const paint = () => {
      const s = sky(Date.now(), regionById(loadRegion()));
      document.documentElement.dataset.sky = s;
      document.head
        .querySelector<HTMLMetaElement>('meta[name="theme-color"]')
        ?.setAttribute("content", THEME_COLOR[s]);
    };
    paint();
    const timer = setInterval(paint, 60_000);
    window.addEventListener(REGION_CHANGED, paint);
    return () => {
      clearInterval(timer);
      window.removeEventListener(REGION_CHANGED, paint);
    };
  }, []);
}

export function today(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function message(e: unknown): string {
  return e instanceof Error ? e.message : "失敗した";
}

export function App() {
  const [state, setState] = useState<"loading" | "out" | "agree" | "in" | "error">("loading");
  const [version, setVersion] = useState(0);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState("");
  const [loginError, setLoginError] = useState("");
  useSky();
  const check = () => {
    api.me().then(
      (m) => {
        if (!m.signedIn) {
          setState("out");
          return;
        }
        api.profile().then(
          (p) => {
            setProfile(p);
            setVersion(p.termsVersion);
            setState(p.agreedVersion < p.termsVersion ? "agree" : "in");
          },
          // ログインはできているので、黙って Welcome に戻さない。理由を出し、もう一度読めるようにする
          (e: unknown) => {
            setError(message(e));
            setState("error");
          },
        );
      },
      () => setState("out"),
    );
  };
  // Google から戻ったところなら、先にログインを済ませる
  useEffect(() => {
    finishGoogle().then(check, (e: unknown) => {
      setLoginError(message(e));
      check();
    });
  }, []);
  if (state === "loading")
    return (
      <main aria-busy="true">
        <p className="empty">読み込み中</p>
      </main>
    );
  if (state === "error")
    return (
      <main>
        <p role="alert" className="notice">
          {error}
        </p>
        <button type="button" className="btn" onClick={check}>
          もう一度読む
        </button>
      </main>
    );
  if (state === "agree") return <Agree version={version} onDone={() => setState("in")} />;
  return state === "in" ? (
    <Home profile={profile} onOut={() => setState("out")} onProfile={setProfile} />
  ) : (
    <Welcome initialError={loginError} />
  );
}

function Agree({ version, onDone }: { version: number; onDone: () => void }) {
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const go = () => {
    setError("");
    setBusy(true);
    api.agree(version).then(onDone, (e: unknown) => {
      setError(message(e));
      setBusy(false);
    });
  };
  return (
    <main aria-label="同意" className="agree">
      <img className="logo" src="/icons/icon-192.png" alt="" width="96" height="96" />
      <h1 className="big">はじめる前に</h1>
      <label className="field">
        <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
        利用規約とプライバシーポリシーに同意する
      </label>
      <button type="button" className="btn" disabled={!checked || busy} onClick={go}>
        同意してはじめる
      </button>
      <LegalLinks />
      {error && (
        <p role="alert" className="notice">
          {error}
        </p>
      )}
    </main>
  );
}

function Welcome({ initialError }: { initialError: string }) {
  const [error, setError] = useState(initialError);
  const [busy, setBusy] = useState(false);
  const google = () => {
    setError("");
    setBusy(true);
    startGoogle().catch((e: unknown) => {
      setError(message(e));
      setBusy(false);
    });
  };
  return (
    <main className="welcome">
      <img className="logo" src="/icons/icon-192.png" alt="" width="96" height="96" />
      <h1 className="big">夢日記</h1>
      <p className="tagline">起きてすぐの夢の断片を、10 秒で残す</p>
      {/* ログインは Google だけ (持ち主の決定 2026-12-09)。はじめての人も前からの人も同じボタン */}
      <button type="button" className="btn" disabled={busy} onClick={google}>
        Google ではじめる
      </button>
      {error && (
        <p role="alert" className="notice">
          {error}
        </p>
      )}
      <LegalLinks />
    </main>
  );
}
