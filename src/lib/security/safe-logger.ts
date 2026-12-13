export interface OperationalLogEntry {
  event: string;
  requestId: string;
  status: number;
  durationMs: number;
  errorCode?: string;
}

/**
 * Emits minimal operational telemetry with zero raw client requests, prompts,
 * emails, session tokens, or API keys.
 */
export function logSafeOperationalEvent(entry: OperationalLogEntry): void {
  if (process.env.NODE_ENV === "test") return;
  const payload = {
    ts: new Date().toISOString(),
    event: entry.event,
    requestId: entry.requestId,
    status: entry.status,
    durationMs: Math.round(entry.durationMs),
    ...(entry.errorCode ? { errorCode: entry.errorCode } : {}),
  };
  console.info(JSON.stringify(payload));
}
