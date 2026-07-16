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

const SCORE_PROOF_VERSION = 1;
const EVENT_CODE: Record<ScoreProofEventType, number> = {
  coin: 1,
  rune: 2,
  moth: 3,
  wisp: 4,
  heart: 5,
  damage: 6,
  stage_clear: 7,
};

const pushVarint = (bytes: number[], rawValue: number) => {
  let value = Math.max(0, Math.floor(rawValue));
  do {
    const digit = value % 128;
    value = Math.floor(value / 128);
    bytes.push(digit + (value > 0 ? 128 : 0));
  } while (value > 0);
};

const bytesToBase64Url = (bytes: Uint8Array) => {
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(
      ...bytes.subarray(offset, offset + chunkSize),
    );
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
};

export const encodeScoreProof = (events: ScoreProofEvent[]) => {
  const bytes: number[] = [SCORE_PROOF_VERSION];
  pushVarint(bytes, events.length);

  for (const event of events) {
    bytes.push(EVENT_CODE[event.type]);
    pushVarint(bytes, event.elapsedMs);
    pushVarint(bytes, event.stage);
    pushVarint(bytes, event.objectId);
  }

  return bytesToBase64Url(new Uint8Array(bytes));
};
