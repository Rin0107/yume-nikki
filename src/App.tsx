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
  const [state, setState] = useState<"loading" | "out" | "in">("loading");
  useEffect(() => {
    api.me().then(
      () => setState("in"),
      () => setState("out"),
    );
  }, []);
  if (state === "loading") return <main aria-busy="true" />;
  return state === "in" ? <Home onOut={() => setState("out")} /> : <Welcome onIn={() => setState("in")} />;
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
