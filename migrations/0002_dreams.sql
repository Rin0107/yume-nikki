-- 持つのは: ランダムなユーザー名と同意した規約の版・夢の本文と見た日・スタンプ・通報・ミュート・回数の記録の時刻だけ。
-- 本名・メール・パスワード・場所・IP・User-Agent は持たない (scripts/data-guard.mjs が欄の名前を検査する)。

CREATE TABLE profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  handle TEXT NOT NULL UNIQUE,
  agreed_version INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE dreams (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  dreamt_on TEXT NOT NULL,
  is_public INTEGER NOT NULL DEFAULT 0,
  hidden INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX dreams_user ON dreams(user_id, dreamt_on);
CREATE INDEX dreams_public ON dreams(is_public, hidden, created_at);

CREATE TABLE stamps (
  dream_id TEXT NOT NULL REFERENCES dreams(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (dream_id, user_id, kind)
);
CREATE INDEX stamps_user ON stamps(user_id);

CREATE TABLE reports (
  dream_id TEXT NOT NULL REFERENCES dreams(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (dream_id, user_id)
);
CREATE INDEX reports_user ON reports(user_id);

CREATE TABLE mutes (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  muted_user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, muted_user)
);
CREATE INDEX mutes_muted ON mutes(muted_user);

CREATE TABLE actions (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX actions_user ON actions(user_id, action, created_at);
