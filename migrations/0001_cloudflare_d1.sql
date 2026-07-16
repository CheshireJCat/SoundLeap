CREATE TABLE IF NOT EXISTS endless_leaderboard (
  player_key TEXT PRIMARY KEY NOT NULL,
  display_name TEXT NOT NULL,
  score INTEGER NOT NULL DEFAULT 0 CHECK (score >= 0),
  stage INTEGER NOT NULL DEFAULT 1 CHECK (stage >= 1 AND stage <= 300),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_endless_leaderboard_rank
  ON endless_leaderboard (score DESC, stage DESC, updated_at ASC);

CREATE TABLE IF NOT EXISTS endless_runs (
  run_id TEXT PRIMARY KEY NOT NULL,
  player_key TEXT NOT NULL,
  issued_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'consumed')),
  event_digest TEXT,
  score INTEGER,
  stage INTEGER,
  consumed_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_endless_runs_player_issued
  ON endless_runs (player_key, issued_at DESC);

CREATE INDEX IF NOT EXISTS idx_endless_runs_expires
  ON endless_runs (expires_at);
