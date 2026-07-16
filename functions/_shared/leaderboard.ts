export interface StoredEntry {
  player_key: string;
  display_name: string;
  score: number;
  stage: number;
  created_at: number;
  updated_at: number;
}

export const PLAYER_KEY_PATTERN = /^[A-Za-z0-9-]{8,64}$/;

export const sanitizeName = (value: unknown) =>
  Array.from(
    String(value ?? "")
      .replace(/[\u0000-\u001f\u007f]/g, "")
      .trim(),
  )
    .slice(0, 16)
    .join("");

export const publicEntry = (entry: StoredEntry, isMe = false) => ({
  display_name: sanitizeName(entry.display_name) || "无名旅人",
  score: Math.max(0, Math.floor(Number(entry.score) || 0)),
  stage: Math.max(1, Math.floor(Number(entry.stage) || 1)),
  is_me: isMe,
});

export const upsertLeaderboardEntry = async (
  db: D1Database,
  entry: {
    playerKey: string;
    displayName: string;
    score: number;
    stage: number;
    now: number;
  },
) => {
  await db
    .prepare(
      `INSERT INTO endless_leaderboard (
        player_key,
        display_name,
        score,
        stage,
        created_at,
        updated_at
      ) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(player_key) DO UPDATE SET
        display_name = excluded.display_name,
        score = CASE
          WHEN excluded.score > endless_leaderboard.score
            THEN excluded.score
          ELSE endless_leaderboard.score
        END,
        stage = CASE
          WHEN excluded.score > endless_leaderboard.score
            THEN excluded.stage
          ELSE endless_leaderboard.stage
        END,
        updated_at = CASE
          WHEN excluded.score > endless_leaderboard.score
            OR excluded.display_name <> endless_leaderboard.display_name
            THEN excluded.updated_at
          ELSE endless_leaderboard.updated_at
        END`,
    )
    .bind(
      entry.playerKey,
      entry.displayName,
      entry.score,
      entry.stage,
      entry.now,
      entry.now,
    )
    .run();

  const stored = await db
    .prepare(
      `SELECT
        player_key,
        display_name,
        score,
        stage,
        created_at,
        updated_at
      FROM endless_leaderboard
      WHERE player_key = ?
      LIMIT 1`,
    )
    .bind(entry.playerKey)
    .first<StoredEntry>();

  if (!stored) throw new Error("排行榜记录写入失败");
  return stored;
};
