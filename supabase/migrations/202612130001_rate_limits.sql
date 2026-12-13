-- Reqwise Phase 5: Persistent Atomic Distributed Rate Limiting
-- Strictly isolated to server-side service_role RPC execution. No public/anon/authenticated access.

CREATE TABLE IF NOT EXISTS public.api_rate_limits (
  scope_key TEXT PRIMARY KEY CHECK (char_length(scope_key) BETWEEN 1 AND 180),
  bucket_type TEXT NOT NULL CHECK (bucket_type IN ('minute', 'hour', 'day')),
  window_start TIMESTAMPTZ NOT NULL DEFAULT now(),
  window_seconds INTEGER NOT NULL CHECK (window_seconds > 0 AND window_seconds <= 86400),
  request_count INTEGER NOT NULL DEFAULT 1 CHECK (request_count >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_api_rate_limits_window_start
  ON public.api_rate_limits (window_start);

ALTER TABLE public.api_rate_limits ENABLE ROW LEVEL SECURITY;

-- Zero RLS policies and zero privileges for PUBLIC, anon, or authenticated callers.
REVOKE ALL ON TABLE public.api_rate_limits FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.api_rate_limits TO service_role;

CREATE OR REPLACE FUNCTION public.cleanup_expired_rate_limits(
  p_max_batch INTEGER DEFAULT 250
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deleted INTEGER := 0;
BEGIN
  WITH expired AS (
    SELECT scope_key
    FROM public.api_rate_limits
    WHERE window_start + make_interval(secs => GREATEST(window_seconds, 3600)) < (now() - INTERVAL '1 hour')
    ORDER BY window_start ASC
    LIMIT GREATEST(1, LEAST(p_max_batch, 1000))
  )
  DELETE FROM public.api_rate_limits r
  USING expired e
  WHERE r.scope_key = e.scope_key;

  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.cleanup_expired_rate_limits(INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_expired_rate_limits(INTEGER) TO service_role;

CREATE OR REPLACE FUNCTION public.consume_rate_limit(
  p_scope_key TEXT,
  p_bucket_type TEXT,
  p_max_requests INTEGER,
  p_window_seconds INTEGER
)
RETURNS TABLE (
  allowed BOOLEAN,
  remaining INTEGER,
  retry_after_seconds INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now TIMESTAMPTZ := now();
  v_count INTEGER;
  v_window_start TIMESTAMPTZ;
  v_window_seconds INTEGER;
  v_allowed BOOLEAN;
  v_retry INTEGER;
BEGIN
  IF p_scope_key IS NULL OR char_length(trim(p_scope_key)) = 0 OR char_length(p_scope_key) > 180 THEN
    RAISE EXCEPTION 'Invalid rate limit scope_key' USING ERRCODE = '22023';
  END IF;

  IF p_bucket_type NOT IN ('minute', 'hour', 'day') THEN
    RAISE EXCEPTION 'Invalid rate limit bucket_type' USING ERRCODE = '22023';
  END IF;

  IF p_max_requests IS NULL OR p_max_requests <= 0 THEN
    RAISE EXCEPTION 'Invalid p_max_requests' USING ERRCODE = '22023';
  END IF;

  IF p_window_seconds IS NULL OR p_window_seconds <= 0 OR p_window_seconds > 86400 THEN
    RAISE EXCEPTION 'Invalid p_window_seconds' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.api_rate_limits AS rl (
    scope_key,
    bucket_type,
    window_start,
    window_seconds,
    request_count,
    updated_at
  )
  VALUES (
    p_scope_key,
    p_bucket_type,
    v_now,
    p_window_seconds,
    1,
    v_now
  )
  ON CONFLICT (scope_key) DO UPDATE
  SET
    bucket_type = EXCLUDED.bucket_type,
    window_start = CASE
      WHEN rl.window_start + make_interval(secs => rl.window_seconds) <= v_now THEN v_now
      ELSE rl.window_start
    END,
    window_seconds = CASE
      WHEN rl.window_start + make_interval(secs => rl.window_seconds) <= v_now THEN EXCLUDED.window_seconds
      ELSE rl.window_seconds
    END,
    request_count = CASE
      WHEN rl.window_start + make_interval(secs => rl.window_seconds) <= v_now THEN 1
      WHEN rl.request_count < p_max_requests THEN rl.request_count + 1
      ELSE p_max_requests + 1
    END,
    updated_at = v_now
  RETURNING rl.request_count, rl.window_start, rl.window_seconds
  INTO v_count, v_window_start, v_window_seconds;

  -- Check whether the row was incremented within quota or remained capped.
  -- Notice: if it was ALREADY at p_max_requests before this conflict update within the active window,
  -- request_count stays p_max_requests ONLY if we also detect no-increment via updated_at OR simpler:
  -- check count <= p_max_requests won't distinguish "just hit N" vs "blocked at N".
  -- Avoid ambiguity cleanly by allowing request_count to reach p_max_requests + 1 when rejected, clamped!
  IF random() < 0.03 THEN
    PERFORM public.cleanup_expired_rate_limits(100);
  END IF;

  v_allowed := v_count <= p_max_requests;
  v_retry := GREATEST(
    1,
    CEIL(EXTRACT(EPOCH FROM (v_window_start + make_interval(secs => v_window_seconds) - v_now)))::INTEGER
  );

  RETURN QUERY SELECT
    v_allowed,
    GREATEST(0, p_max_requests - LEAST(v_count, p_max_requests)),
    CASE WHEN v_allowed THEN 0 ELSE v_retry END;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_rate_limit(TEXT, TEXT, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_rate_limit(TEXT, TEXT, INTEGER, INTEGER) TO service_role;
