import { postJson } from "@/lib/api";
import { encodeScoreProof, type ScoreProofEvent } from "./scoreProof";

export interface LeaderboardEntry {
  display_name: string;
  score: number;
  stage: number;
  is_me?: boolean;
}

export interface LocalPlayerProfile {
  playerKey: string;
  name: string;
  bestScore: number;
  bestStage: number;
  syncedScore: number;
}

export interface EndlessRunTicket {
  ticket: string;
  expires_at: number;
}

const PLAYER_STORAGE_KEY = "voice-runner-player-v1";

const createPlayerKey = () => {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `runner-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
};

export const sanitizePlayerName = (value: string) =>
  Array.from(value.replace(/[\u0000-\u001f\u007f]/g, "").trim())
    .slice(0, 16)
    .join("");

export const getPlayerNameLength = (value: string) => Array.from(value).length;

export const createLocalPlayerProfile = (): LocalPlayerProfile => ({
  playerKey: createPlayerKey(),
  name: "",
  bestScore: 0,
  bestStage: 0,
  syncedScore: 0,
});

export const loadLocalPlayerProfile = (): LocalPlayerProfile => {
  if (typeof window === "undefined") return createLocalPlayerProfile();
  try {
    const rawValue = window.localStorage.getItem(PLAYER_STORAGE_KEY);
    if (!rawValue) return createLocalPlayerProfile();
    const parsed = JSON.parse(rawValue) as Partial<LocalPlayerProfile>;
    return {
      playerKey:
        typeof parsed.playerKey === "string" && parsed.playerKey.length >= 8
          ? parsed.playerKey.slice(0, 64)
          : createPlayerKey(),
      name: sanitizePlayerName(String(parsed.name ?? "")),
      bestScore: Math.max(0, Math.floor(Number(parsed.bestScore) || 0)),
      bestStage: Math.max(0, Math.floor(Number(parsed.bestStage) || 0)),
      syncedScore: Math.max(0, Math.floor(Number(parsed.syncedScore) || 0)),
    };
  } catch {
    return createLocalPlayerProfile();
  }
};

export const saveLocalPlayerProfile = (profile: LocalPlayerProfile) => {
  try {
    window.localStorage.setItem(PLAYER_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Local persistence is best-effort in strict privacy modes.
  }
};

const normalizeEntry = (
  entry: LeaderboardEntry,
  anonymousName = "Anonymous",
): LeaderboardEntry => ({
  ...entry,
  display_name: sanitizePlayerName(String(entry.display_name || anonymousName)),
  score: Math.max(0, Math.floor(Number(entry.score) || 0)),
  stage: Math.max(0, Math.floor(Number(entry.stage) || 0)),
});

export const fetchLeaderboard = async (
  playerKey?: string,
  anonymousName?: string,
) => {
  const result = await postJson<{
    items: LeaderboardEntry[];
  }>("/api/list-endless-leaderboard", {
    player_key: playerKey,
  });
  return result.items
    .map((entry) => normalizeEntry(entry, anonymousName))
    .slice(0, 50);
};

export const startEndlessRun = async (profile: LocalPlayerProfile) => {
  return postJson<EndlessRunTicket>("/api/start-endless-run", {
    player_key: profile.playerKey,
  });
};

export const submitLeaderboardScore = async (
  displayName: string,
  ticket: string,
  scoreEvents: ScoreProofEvent[],
  anonymousName?: string,
) => {
  const safeName = sanitizePlayerName(displayName);
  if (!safeName) throw new Error("请输入 1 至 16 个字的名字");
  if (!ticket) throw new Error("本次挑战缺少计分凭证，请重新开始");
  const result = await postJson<{ entry: LeaderboardEntry }>(
    "/api/submit-endless-score",
    {
      display_name: safeName,
      ticket,
      events: encodeScoreProof(scoreEvents),
    },
  );
  return normalizeEntry(result.entry, anonymousName);
};
