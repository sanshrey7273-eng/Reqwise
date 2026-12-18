import "server-only";

import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";

export const DEFAULT_JUDGE_DEMO_EMAIL = "judge@reqwise.app";
export const JUDGE_DEMO_FULL_NAME = "Reqwise Judge Demo";

export interface JudgeDemoCredentials {
  email: string;
  password: string;
}

/**
 * Reads configured Judge Demo credentials strictly on the server.
 * Returns null if `REQWISE_JUDGE_DEMO_PASSWORD` is absent so no default secret is ever hardcoded.
 */
export function getJudgeDemoCredentials(): JudgeDemoCredentials | null {
  const email = (
    process.env.REQWISE_JUDGE_DEMO_EMAIL?.trim() || DEFAULT_JUDGE_DEMO_EMAIL
  ).toLowerCase();
  const password = process.env.REQWISE_JUDGE_DEMO_PASSWORD?.trim();

  if (!email || !password || password.length < 12) {
    return null;
  }

  return { email, password };
}

export function createSupabaseAdminClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const secretKey =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !secretKey) {
    throw new Error(
      "Server Supabase URL and secret key are required for admin operations."
    );
  }

  return createClient(url, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

async function findAuthUserByEmail(
  admin: SupabaseClient,
  email: string
): Promise<User | null> {
  const normalized = email.trim().toLowerCase();
  let page = 1;
  const perPage = 100;

  while (page <= 20) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage,
    });
    if (error) {
      throw new Error(`Failed to list Supabase users: ${error.message}`);
    }
    const users = data?.users ?? [];
    const match = users.find(
      (u) => (u.email ?? "").trim().toLowerCase() === normalized
    );
    if (match) return match;
    if (users.length < perPage) break;
    page += 1;
  }

  return null;
}

/**
 * Idempotently provisions or synchronizes the dedicated `judge` demo user
 * via Supabase Auth Admin API without storing any plaintext password in DB tables.
 */
export async function ensureJudgeDemoAccount(
  credentials: JudgeDemoCredentials
): Promise<User> {
  const admin = createSupabaseAdminClient();
  const existing = await findAuthUserByEmail(admin, credentials.email);

  let user: User;
  if (!existing) {
    const { data, error } = await admin.auth.admin.createUser({
      email: credentials.email,
      password: credentials.password,
      email_confirm: true,
      app_metadata: {
        role: "judge",
        is_demo_judge: true,
      },
      user_metadata: {
        full_name: JUDGE_DEMO_FULL_NAME,
      },
    });
    if (error || !data.user) {
      throw new Error(error?.message || "Failed to create Judge Demo account.");
    }
    user = data.user;
  } else {
    const { data, error } = await admin.auth.admin.updateUserById(existing.id, {
      password: credentials.password,
      email_confirm: true,
      app_metadata: {
        ...(existing.app_metadata ?? {}),
        role: "judge",
        is_demo_judge: true,
      },
      user_metadata: {
        ...(existing.user_metadata ?? {}),
        full_name: JUDGE_DEMO_FULL_NAME,
      },
    });
    if (error || !data.user) {
      throw new Error(error?.message || "Failed to update Judge Demo account.");
    }
    user = data.user;
  }

  await admin
    .from("profiles")
    .upsert(
      { id: user.id, full_name: JUDGE_DEMO_FULL_NAME },
      { onConflict: "id" }
    );

  return user;
}
