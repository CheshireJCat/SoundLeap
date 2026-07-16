import {
  ConfigurationError,
  errorResponse,
  json,
  readJson,
  requireDatabase,
  requireSigningSecret,
  type Env,
} from "../_shared/http";
import { PLAYER_KEY_PATTERN } from "../_shared/leaderboard";
import { RUN_TTL_MS, signTicket, type TicketPayload } from "../_shared/ticket";

interface RequestBody {
  player_key?: unknown;
}

export const onRequest: PagesFunction<Env> = async ({ request, env }) => {
  if (request.method !== "POST") {
    return errorResponse("Method not allowed", 405);
  }

  const body = await readJson<RequestBody>(request);
  const playerKey = typeof body?.player_key === "string" ? body.player_key : "";
  if (!PLAYER_KEY_PATTERN.test(playerKey)) {
    return errorResponse("设备标识不正确，请刷新页面后重试", 400);
  }

  try {
    const db = requireDatabase(env);
    const secret = requireSigningSecret(env);
    const issuedAt = Date.now();
    const recent = await db
      .prepare(
        `SELECT run_id
        FROM endless_runs
        WHERE player_key = ?
          AND issued_at > ?
        ORDER BY issued_at DESC
        LIMIT 1`,
      )
      .bind(playerKey, issuedAt - 2_000)
      .first<{ run_id: string }>();

    if (recent) {
      return errorResponse("挑战准备得太频繁，请稍后再试", 429);
    }

    const expiresAt = issuedAt + RUN_TTL_MS;
    const runId = crypto.randomUUID();
    const payload: TicketPayload = {
      v: 1,
      rid: runId,
      pk: playerKey,
      iat: issuedAt,
      exp: expiresAt,
    };
    const ticket = await signTicket(payload, secret);

    await db.batch([
      db
        .prepare(
          `DELETE FROM endless_runs
          WHERE player_key = ?
            AND expires_at < ?`,
        )
        .bind(playerKey, issuedAt - 7 * 24 * 60 * 60 * 1_000),
      db
        .prepare(
          `INSERT INTO endless_runs (
            run_id,
            player_key,
            issued_at,
            expires_at,
            status
          ) VALUES (?, ?, ?, ?, 'active')`,
        )
        .bind(runId, playerKey, issuedAt, expiresAt),
    ]);

    return json({ ticket, expires_at: expiresAt }, 201);
  } catch (error) {
    if (error instanceof ConfigurationError) {
      return errorResponse(error.message, 503);
    }
    return errorResponse("挑战凭证暂时无法创建", 503);
  }
};
