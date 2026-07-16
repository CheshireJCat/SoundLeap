import { PLAYER_KEY_PATTERN } from "./leaderboard";

export interface TicketPayload {
  v: 1;
  rid: string;
  pk: string;
  iat: number;
  exp: number;
}

export const RUN_TTL_MS = 4 * 60 * 60 * 1_000;
const RUN_ID_PATTERN = /^[0-9a-f-]{36}$/i;
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

export class TicketError extends Error {}

const bytesToBase64Url = (bytes: Uint8Array) => {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
};

const base64UrlToBytes = (value: string) => {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) {
    throw new TicketError("挑战凭证格式不正确");
  }
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(padded + "=".repeat((4 - (padded.length % 4)) % 4));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
};

const importSigningKey = (secret: string, usage: "sign" | "verify") =>
  crypto.subtle.importKey(
    "raw",
    textEncoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    [usage],
  );

export const signTicket = async (payload: TicketPayload, secret: string) => {
  const encodedPayload = bytesToBase64Url(
    textEncoder.encode(JSON.stringify(payload)),
  );
  const key = await importSigningKey(secret, "sign");
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    textEncoder.encode(encodedPayload),
  );
  return `${encodedPayload}.${bytesToBase64Url(new Uint8Array(signature))}`;
};

export const verifyTicket = async (ticket: string, secret: string) => {
  if (ticket.length > 4_096) {
    throw new TicketError("挑战凭证格式不正确");
  }
  const parts = ticket.split(".");
  if (parts.length !== 2) throw new TicketError("挑战凭证格式不正确");

  let payload: TicketPayload;
  let signature: Uint8Array;
  try {
    payload = JSON.parse(
      textDecoder.decode(base64UrlToBytes(parts[0])),
    ) as TicketPayload;
    signature = base64UrlToBytes(parts[1]);
  } catch (error) {
    if (error instanceof TicketError) throw error;
    throw new TicketError("挑战凭证格式不正确");
  }

  const key = await importSigningKey(secret, "verify");
  const signatureValid = await crypto.subtle.verify(
    "HMAC",
    key,
    signature,
    textEncoder.encode(parts[0]),
  );
  if (!signatureValid) throw new TicketError("挑战凭证签名无效");

  const now = Date.now();
  if (
    payload.v !== 1 ||
    !RUN_ID_PATTERN.test(String(payload.rid ?? "")) ||
    !PLAYER_KEY_PATTERN.test(String(payload.pk ?? "")) ||
    !Number.isSafeInteger(payload.iat) ||
    !Number.isSafeInteger(payload.exp) ||
    payload.iat > now + 60_000 ||
    payload.exp <= payload.iat ||
    payload.exp - payload.iat > RUN_TTL_MS + 1_000
  ) {
    throw new TicketError("挑战凭证内容无效");
  }
  if (now > payload.exp) throw new TicketError("本次挑战凭证已过期");
  return payload;
};

export const digestEvents = async (events: string) => {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    textEncoder.encode(events),
  );
  return bytesToBase64Url(new Uint8Array(digest));
};
