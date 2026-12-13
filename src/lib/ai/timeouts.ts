export const AI_REQUEST_TIMEOUT_MS = 28_000;
export const AI_MAX_RETRIES = 1;
export const AI_RETRY_BACKOFF_MS = 600;

/**
 * Total worst-case backend execution window across initial attempt + bounded retries,
 * fitting safely within a 60-second serverless function budget.
 */
export const BACKEND_MAX_WAIT_MS =
  AI_REQUEST_TIMEOUT_MS * (AI_MAX_RETRIES + 1) + AI_RETRY_BACKOFF_MS;

export const CLIENT_ANALYSIS_TIMEOUT_MS = BACKEND_MAX_WAIT_MS + 4_800;
