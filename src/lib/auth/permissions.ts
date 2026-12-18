import type { User } from "@supabase/supabase-js";

export type AppUserRole = "judge" | "user";

export interface AppUserPermissions {
  role: AppUserRole;
  isJudgeDemo: boolean;
  canExploreAllCoreFeatures: true;
  canMutateOwnProjects: true;
  canMutateSharedCredentials: boolean;
  canAccessAdminPrivileges: false;
}

/**
 * Extracts the server-assigned application role from Supabase `app_metadata`.
 * Never reads writable `user_metadata` so authenticated callers cannot escalate privileges.
 */
export function getUserAppRole(
  user: Pick<User, "app_metadata"> | null | undefined
): AppUserRole {
  return user?.app_metadata?.role === "judge" ? "judge" : "user";
}

export function isJudgeDemoUser(
  user: Pick<User, "app_metadata"> | null | undefined
): boolean {
  return getUserAppRole(user) === "judge";
}

/**
 * Resolves application-level permissions for an authenticated user.
 * Judges receive full access to core Reqwise workflows scoped to their own RLS rows,
 * zero Supabase administrative privileges, and read-only protection on shared demo credentials.
 */
export function getUserPermissions(
  user: Pick<User, "app_metadata"> | null | undefined
): AppUserPermissions {
  const role = getUserAppRole(user);
  const isJudgeDemo = role === "judge";

  return {
    role,
    isJudgeDemo,
    canExploreAllCoreFeatures: true,
    canMutateOwnProjects: true,
    canMutateSharedCredentials: !isJudgeDemo,
    canAccessAdminPrivileges: false,
  };
}
