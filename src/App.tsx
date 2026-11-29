// 最小の画面 (雛形)。見た目は docs/design-system.md を決めてから作り直す。
import { useEffect, useState } from "react";
import { api } from "./client";
import { LegalLinks } from "./Legal";
import { login, register } from "./passkey";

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
  const [error, setError] = useState("");
  const check = () => {
    setState("loading");
    api.me().then(
      () =>
        api.profile().then(
          (p) => {
            setVersion(p.termsVersion);
            setState(p.agreedVersion < p.termsVersion ? "agree" : "in");
          },
          // ログインはできているので、黙って Welcome に戻さない。理由を出し、もう一度読めるようにする
          (e: unknown) => {
            setError(message(e));
            setState("error");
          },
        ),
      () => setState("out"),
    );
  };
  useEffect(check, []);
  if (state === "loading") return <main aria-busy="true" />;
  if (state === "error")
    return (
      <main>
        <p role="alert">{error}</p>
        <button type="button" onClick={check}>
          もう一度読む
        </button>
      </main>
    );
  if (state === "agree") return <Agree version={version} onDone={() => setState("in")} />;
  return state === "in" ? <Home onOut={() => setState("out")} /> : <Welcome onIn={check} />;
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
    <main aria-label="同意">
      <h1>はじめる前に</h1>
      <LegalLinks />
      <label>
        <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />{" "}
        利用規約とプライバシーポリシーに同意する
      </label>
      <button type="button" disabled={!checked || busy} onClick={go}>
        同意してはじめる
      </button>
      {error && <p role="alert">{error}</p>}
    </main>
  );
}

function Welcome({ onIn }: { onIn: () => void }) {
  const [error, setError] = useState("");
  const run = (f: () => Promise<void>) => () => {
    setError("");
    f().then(onIn, (e: unknown) => setError(message(e)));
  };
  return (
    <main>
      <h1>{"yume-nikki"}</h1>
      {/* prettier-ignore */}
      <p data-testid="goal">{"規約に同意してパスキーでログインし、起き抜けの夢の断片を 10 秒で日記に残して見返せる。見せたい夢だけ公開すると新着の流れに並び、絵文字のスタンプで反応できる"}</p>
      <p>ログインはパスキーだけ。パスワードもメールアドレスも要りません。</p>
      {/* パスキーに名前を付けさせない (持ち主の指定、2026-11-26)。端末の一覧にはアプリの名前で出る */}
      <button type="button" onClick={run(() => register("yume-nikki"))}>
        はじめる
      </button>
      <button type="button" onClick={run(login)}>
        パスキーでログイン
      </button>
      {error && <p role="alert">{error}</p>}
      <LegalLinks />
    </main>
  );
}

// 仮の画面 (あとの task が夢の画面とアカウントのシートを作る)
function Home({ onOut }: { onOut: () => void }) {
  return (
    <main>
      <h1>夢日記</h1>
      <footer>
        <a href="/api/export" download="yume-nikki.json">
          データを書き出す
        </a>
        <button type="button" onClick={() => api.logout().then(onOut, onOut)}>
          ログアウト
        </button>
        <button
          type="button"
          onClick={() => {
            if (confirm("アカウントと全データを消します。よろしいですか?"))
              api.deleteAccount().then(onOut, onOut);
          }}
        >
          アカウントと全データを消す
        </button>
      </footer>
    </main>
  );
}
