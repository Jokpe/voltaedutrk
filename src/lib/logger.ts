/**
 * Minimal structured logger. Logs one JSON object per line so a platform can
 * index events without parsing stack-trace prose. Never pass passwords, tokens
 * or full email addresses in `fields`.
 */

type Level = "info" | "warn" | "error";

function emit(level: Level, event: string, fields: Record<string, unknown> = {}): void {
  const line = JSON.stringify({
    at: new Date().toISOString(),
    level,
    event,
    ...fields,
  });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export const logInfo = (event: string, fields?: Record<string, unknown>) =>
  emit("info", event, fields);
export const logWarn = (event: string, fields?: Record<string, unknown>) =>
  emit("warn", event, fields);
export const logError = (event: string, fields?: Record<string, unknown>) =>
  emit("error", event, fields);
