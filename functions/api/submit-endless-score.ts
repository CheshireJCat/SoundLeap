import {
  ConfigurationError,
  errorResponse,
  json,
  readJson,
  requireDatabase,
  requireSigningSecret,
  type Env,
} from "../_shared/http";
import {
  publicEntry,
  sanitizeName,
  upsertLeaderboardEntry,
} from "../_shared/leaderboard";
import {
  calculateVerifiedScore,
  decodeScoreProof,
  ScoreProofError,
  type VerifiedScore,
} from "../_shared/score-proof";
import { digestEvents, TicketError, verifyTicket } from "../_shared/ticket";

interface Submission {
  display_name?: unknown;
  ticket?: unknown;
  events?: unknown;
}

interface RunRow {
  run_id: string;
  player_key: string;
  issued_at: number;
  expires_at: number;
  status: "active" | "consumed";
  event_digest: string | null;
  score: number | null;
  stage: number | null;
  consumed_at: number | null;
}

const EVENT_CLOCK_SKEW_MS = 15_000;

const readRun = (db: D1Database, runId: string) =>
  db
    .prepare(
      `SELECT
        run_id,
        player_key,
        issued_at,
        expires_at,
        status,
        event_digest,
        score,
        stage,
        consumed_at
      FROM endless_runs
      WHERE run_id = ?
      LIMIT 1`,
    )
    .bind(runId)
    .first<RunRow>();

const reuseConsumedScore = (
  run: RunRow,
  eventDigest: string,
  verifiedScore: VerifiedScore,
) => {
  if (
    run.event_digest !== eventDigest ||
    !Number.isSafeInteger(Number(run.score)) ||
    !Number.isSafeInteger(Number(run.stage))
  ) {
    return null;
  }
  return {
    ...verifiedScore,
    score: Number(run.score),
    stage: Number(run.stage),
  };
};

export const onRequest: PagesFunction<Env> = async ({ request, env }) => {
  if (request.method !== "POST") {
    return errorResponse("Method not allowed", 405);
  }

  const body = await readJson<Submission>(request);
  if (!body) return errorResponse("请求格式不正确", 400);

  const displayName = sanitizeName(body.display_name);
  const ticket = typeof body.ticket === "string" ? body.ticket : "";
  const encodedEvents = typeof body.events === "string" ? body.events : "";
  if (!displayName) {
    return errorResponse("请输入 1 至 16 个字的名字", 400);
  }

  try {
    const db = requireDatabase(env);
    const secret = requireSigningSecret(env);
    const ticketPayload = await verifyTicket(ticket, secret);
    let verifiedScore = calculateVerifiedScore(decodeScoreProof(encodedEvents));
    const eventDigest = await digestEvents(encodedEvents);
    const now = Date.now();

    if (verifiedScore.score <= 0) {
      return errorResponse("至少获得 1 分才能上榜", 422);
    }

    let run = await readRun(db, ticketPayload.rid);
    if (!run) {
      return errorResponse("本次挑战不存在或已经过期", 410);
    }
    if (
      run.player_key !== ticketPayload.pk ||
      Number(run.issued_at) !== ticketPayload.iat ||
      Number(run.expires_at) !== ticketPayload.exp
    ) {
      return errorResponse("挑战凭证与运行记录不匹配", 401);
    }
    if (verifiedScore.durationMs > now - run.issued_at + EVENT_CLOCK_SKEW_MS) {
      return errorResponse("成绩事件时间超过本局实际运行时间", 422);
    }

    if (run.status === "consumed") {
      const consumedScore = reuseConsumedScore(run, eventDigest, verifiedScore);
      if (!consumedScore) {
        return errorResponse("本次挑战已经结算", 409);
      }
      verifiedScore = consumedScore;
    } else {
      const consumed = await db
        .prepare(
          `UPDATE endless_runs
          SET
            status = 'consumed',
            event_digest = ?,
            score = ?,
            stage = ?,
            consumed_at = ?
          WHERE run_id = ?
            AND status = 'active'
            AND expires_at >= ?`,
        )
        .bind(
          eventDigest,
          verifiedScore.score,
          verifiedScore.stage,
          now,
          ticketPayload.rid,
          now,
        )
        .run();

      if ((consumed.meta.changes ?? 0) === 0) {
        run = await readRun(db, ticketPayload.rid);
        if (!run) {
          return errorResponse("本次挑战不存在或已经过期", 410);
        }
        const consumedScore = reuseConsumedScore(
          run,
          eventDigest,
          verifiedScore,
        );
        if (!consumedScore) {
          return errorResponse("本次挑战状态发生变化，请重试", 409);
        }
        verifiedScore = consumedScore;
      }
    }

    const stored = await upsertLeaderboardEntry(db, {
      playerKey: ticketPayload.pk,
      displayName,
      score: verifiedScore.score,
      stage: verifiedScore.stage,
      now,
    });

    return json({ entry: publicEntry(stored, true) });
  } catch (error) {
    if (error instanceof ScoreProofError) {
      return errorResponse(error.message, 422);
    }
    if (error instanceof TicketError) {
      return errorResponse(error.message, 401);
    }
    if (error instanceof ConfigurationError) {
      return errorResponse(error.message, 503);
    }
    return errorResponse("排行榜繁忙，请稍后重试", 503);
  }
};
