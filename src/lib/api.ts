interface ApiErrorBody {
  message?: unknown;
}

export const postJson = async <T>(
  path: string,
  body: Record<string, unknown>,
): Promise<T> => {
  let response: Response;
  try {
    response = await fetch(path, {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("网络连接失败，请稍后重试");
  }

  const data = (await response.json().catch(() => ({}))) as T & ApiErrorBody;
  if (!response.ok) {
    const message =
      typeof data.message === "string" && data.message.trim()
        ? data.message
        : "服务暂时不可用";
    throw new Error(message);
  }

  return data;
};
