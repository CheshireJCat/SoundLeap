export type ScoreProofEventType =
  | "coin"
  | "rune"
  | "moth"
  | "wisp"
  | "heart"
  | "damage"
  | "stage_clear";

export interface ScoreProofEvent {
  type: ScoreProofEventType;
  stage: number;
  objectId: number;
  elapsedMs: number;
}

export interface VerifiedScore {
  score: number;
  stage: number;
  eventCount: number;
  durationMs: number;
}

interface MapRule {
  worldWidth: number;
  speed: number;
  coins: number;
  runes: number;
  hearts: number;
  enemies: Array<"moth" | "wisp">;
}

const SCORE_PROOF_VERSION = 1;
const MAX_ENCODED_LENGTH = 400_000;
const MAX_EVENTS = 20_000;
const MAX_DURATION_MS = 4 * 60 * 60 * 1_000;
const MAX_REACHED_STAGE = 300;
const ENDLESS_SPEED_GROWTH = 0.12;
const EVENT_TYPE: Record<number, ScoreProofEventType> = {
  1: "coin",
  2: "rune",
  3: "moth",
  4: "wisp",
  5: "heart",
  6: "damage",
  7: "stage_clear",
};
const MAP_RULES: MapRule[] = [
  {
    worldWidth: 5_600,
    speed: 220,
    coins: 26,
    runes: 8,
    hearts: 1,
    enemies: ["moth", "wisp"],
  },
  {
    worldWidth: 6_400,
    speed: 250,
    coins: 29,
    runes: 9,
    hearts: 1,
    enemies: ["wisp", "moth", "wisp", "moth", "wisp"],
  },
  {
    worldWidth: 7_060,
    speed: 285,
    coins: 35,
    runes: 11,
    hearts: 1,
    enemies: ["moth", "wisp", "moth", "wisp", "moth", "wisp"],
  },
];

export class ScoreProofError extends Error {}

const fail = (message: string): never => {
  throw new ScoreProofError(message);
};

const base64UrlToBytes = (value: string) => {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) fail("成绩凭证编码不正确");
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(padded + "=".repeat((4 - (padded.length % 4)) % 4));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
};

const readVarint = (bytes: Uint8Array, cursor: { value: number }) => {
  let value = 0;
  let multiplier = 1;
  for (let index = 0; index < 5; index += 1) {
    if (cursor.value >= bytes.length) fail("成绩凭证内容不完整");
    const byte = bytes[cursor.value];
    cursor.value += 1;
    value += (byte % 128) * multiplier;
    if (byte < 128) return value;
    multiplier *= 128;
  }
  return fail("成绩凭证数字超出范围");
};

export const decodeScoreProof = (encoded: string): ScoreProofEvent[] => {
  if (!encoded || encoded.length > MAX_ENCODED_LENGTH) {
    return fail("成绩凭证长度不正确");
  }

  let bytes: Uint8Array;
  try {
    bytes = base64UrlToBytes(encoded);
  } catch (error) {
    if (error instanceof ScoreProofError) throw error;
    return fail("成绩凭证编码不正确");
  }

  const cursor = { value: 0 };
  if (bytes[cursor.value] !== SCORE_PROOF_VERSION) {
    return fail("成绩凭证版本不受支持");
  }
  cursor.value += 1;
  const eventCount = readVarint(bytes, cursor);
  if (eventCount > MAX_EVENTS) return fail("成绩事件数量过多");

  const events: ScoreProofEvent[] = [];
  for (let index = 0; index < eventCount; index += 1) {
    if (cursor.value >= bytes.length) fail("成绩凭证内容不完整");
    const type = EVENT_TYPE[bytes[cursor.value]];
    cursor.value += 1;
    if (!type) fail("成绩事件类型不存在");
    events.push({
      type,
      elapsedMs: readVarint(bytes, cursor),
      stage: readVarint(bytes, cursor),
      objectId: readVarint(bytes, cursor),
    });
  }

  if (cursor.value !== bytes.length) fail("成绩凭证包含多余内容");
  return events;
};

const minimumStageDuration = (stage: number, rule: MapRule) => {
  const speedMultiplier = 1 + Math.log2(stage + 1) * ENDLESS_SPEED_GROWTH;
  return Math.floor(
    ((rule.worldWidth - 400) / (rule.speed * speedMultiplier)) * 1_000 * 0.65,
  );
};

const validateObjectId = (objectId: number, count: number) =>
  Number.isSafeInteger(objectId) && objectId >= 0 && objectId < count;

export const calculateVerifiedScore = (
  events: ScoreProofEvent[],
): VerifiedScore => {
  if (events.length === 0) return fail("本局没有可计分事件");
  if (events.length > MAX_EVENTS) return fail("成绩事件数量过多");

  let score = 0;
  let currentStage = 0;
  let health = 2;
  let lastElapsedMs = 0;
  let stageStartedAt = 0;
  const collectedObjects = new Set<string>();

  for (const event of events) {
    if (
      !Number.isSafeInteger(event.elapsedMs) ||
      event.elapsedMs < lastElapsedMs ||
      event.elapsedMs > MAX_DURATION_MS
    ) {
      return fail("成绩事件时间顺序不正确");
    }
    if (health <= 0) return fail("角色倒下后不能继续获得积分");
    if (event.stage !== currentStage) {
      return fail("成绩事件与地图进度不匹配");
    }
    if (currentStage + 1 > MAX_REACHED_STAGE) {
      return fail("本次挑战已超过计分上限");
    }

    const rule = MAP_RULES[currentStage % MAP_RULES.length];
    const objectKey = `${currentStage}:${event.type}:${event.objectId}`;

    switch (event.type) {
      case "coin":
        if (!validateObjectId(event.objectId, rule.coins)) {
          return fail("金币事件不存在于当前地图");
        }
        if (collectedObjects.has(objectKey)) return fail("金币被重复计分");
        collectedObjects.add(objectKey);
        score += 100;
        break;
      case "rune":
        if (!validateObjectId(event.objectId, rule.runes)) {
          return fail("回声事件不存在于当前地图");
        }
        if (collectedObjects.has(objectKey)) return fail("回声被重复计分");
        collectedObjects.add(objectKey);
        score += 250;
        break;
      case "moth":
      case "wisp":
        if (
          !validateObjectId(event.objectId, rule.enemies.length) ||
          rule.enemies[event.objectId] !== event.type
        ) {
          return fail("怪物事件不存在于当前地图");
        }
        if (collectedObjects.has(objectKey)) return fail("怪物被重复计分");
        collectedObjects.add(objectKey);
        score += event.type === "wisp" ? 500 : 350;
        break;
      case "heart":
        if (!validateObjectId(event.objectId, rule.hearts)) {
          return fail("回血事件不存在于当前地图");
        }
        if (collectedObjects.has(objectKey)) return fail("回血道具被重复计分");
        collectedObjects.add(objectKey);
        if (health < 2) {
          health += 1;
          score += 200;
        } else {
          score += 120;
        }
        break;
      case "damage":
        if (event.objectId !== 0) return fail("受伤事件格式不正确");
        health -= 1;
        break;
      case "stage_clear": {
        if (event.objectId !== 0) return fail("通关事件格式不正确");
        const stageDuration = event.elapsedMs - stageStartedAt;
        if (stageDuration < minimumStageDuration(currentStage, rule)) {
          return fail("地图完成速度超出合理范围");
        }
        score += 1_000 + currentStage * 250;
        currentStage += 1;
        stageStartedAt = event.elapsedMs;
        break;
      }
    }

    if (!Number.isSafeInteger(score)) return fail("成绩超出安全范围");
    lastElapsedMs = event.elapsedMs;
  }

  return {
    score,
    stage: currentStage + 1,
    eventCount: events.length,
    durationMs: lastElapsedMs,
  };
};
