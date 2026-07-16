import {
  ConfigurationError,
  errorResponse,
  json,
  readJson,
  requireDatabase,
  type Env,
} from "../_shared/http";
import {
  PLAYER_KEY_PATTERN,
  publicEntry,
  type StoredEntry,
} from "../_shared/leaderboard";

interface RequestBody {
  player_key?: unknown;
}

export const onRequest: PagesFunction<Env> = async ({ request, env }) => {
  if (request.method !== "POST") {
    return errorResponse("Method not allowed", 405);
  }

  const body = await readJson<RequestBody>(request);
  const playerKey =
    typeof body?.player_key === "string" &&
    PLAYER_KEY_PATTERN.test(body.player_key)
      ? body.player_key
      : "";

  try {
    const db = requireDatabase(env);
    const result = await db
      .prepare(
        `SELECT
          player_key,
          display_name,
          score,
          stage,
          created_at,
          updated_at
        FROM endless_leaderboard
        WHERE score > 0
          AND stage BETWEEN 1 AND 300
        ORDER BY score DESC, stage DESC, updated_at ASC
        LIMIT 50`,
      )
      .all<StoredEntry>();

    return json({
      items: result.results.map((entry) =>
        publicEntry(
          entry,
          playerKey.length > 0 && entry.player_key === playerKey,
        ),
      ),
    });
  } catch (error) {
    if (error instanceof ConfigurationError) {
      return errorResponse(error.message, 503);
    }
    return errorResponse("排行榜暂时无法连接", 502);
  }
};
