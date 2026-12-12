"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabasePublicConfig } from "@/lib/supabase/config";

let cachedClient: SupabaseClient | null = null;

export function createBrowserSupabaseClient(): SupabaseClient {
  if (cachedClient) return cachedClient;
  const { url, publishableKey } = getSupabasePublicConfig();
  cachedClient = createBrowserClient(url, publishableKey);
  return cachedClient;
}
