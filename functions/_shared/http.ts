export interface Env {
  DB?: D1Database;
  SCORE_SIGNING_SECRET?: string;
}

export class ConfigurationError extends Error {}

export const json = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: {
      "cache-control": "no-store",
    },
  });

export const errorResponse = (message: string, status: number) =>
  json({ message }, status);

export const requireDatabase = (env: Env) => {
  if (!env.DB) {
    throw new ConfigurationError("排行榜数据库尚未配置");
  }
  return env.DB;
};

export const requireSigningSecret = (env: Env) => {
  const secret = env.SCORE_SIGNING_SECRET?.trim();
  if (!secret || secret.length < 32) {
    throw new ConfigurationError("挑战签名密钥尚未配置");
  }
  return secret;
};

export const readJson = async <T>(request: Request): Promise<T | null> => {
  if (request.method !== "POST") return null;
  return request.json<T>().catch(() => null);
};
