import { NextResponse, type NextRequest } from "next/server";
import { getUserPermissions } from "@/lib/auth/permissions";
import {
  buildMutationRateLimitRules,
  enforceRateLimitRules,
} from "@/lib/security/rate-limiter";
import {
  readBoundedJsonBody,
  verifyJsonContentType,
  verifySameOriginRequest,
} from "@/lib/security/request-guards";
import { getVerifiedServerUser } from "@/lib/supabase/server";
import { UpdateProfileRequestSchema } from "@/lib/validation/project-schema";

const MAX_PROFILE_BYTES = 4 * 1024;

function noStoreJson(
  body: unknown,
  status = 200,
  extraHeaders?: HeadersInit
): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store", ...extraHeaders },
  });
}

export async function GET(): Promise<NextResponse> {
  const auth = await getVerifiedServerUser();
  if (!auth) {
    return noStoreJson(
      { error: "Authentication required.", code: "UNAUTHORIZED" },
      401
    );
  }

  const { data, error } = await auth.supabase
    .from("profiles")
    .select("id, full_name, created_at, updated_at")
    .eq("id", auth.user.id)
    .maybeSingle();

  if (error) {
    return noStoreJson(
      { error: "Unable to load profile.", code: "DB_ERROR" },
      500
    );
  }

  return noStoreJson({
    profile: {
      id: auth.user.id,
      email: auth.user.email ?? "",
      fullName:
        (data?.full_name as string | undefined) ||
        (auth.user.user_metadata?.full_name as string | undefined) ||
        "",
      createdAt: (data?.created_at as string | undefined) ?? auth.user.created_at,
    },
  });
}

export async function PATCH(request: NextRequest): Promise<NextResponse> {
  const originReject = verifySameOriginRequest(request);
  if (originReject) return originReject;

  const contentTypeReject = verifyJsonContentType(request);
  if (contentTypeReject) return contentTypeReject;

  const auth = await getVerifiedServerUser();
  if (!auth) {
    return noStoreJson(
      { error: "Authentication required.", code: "UNAUTHORIZED" },
      401
    );
  }

  const permissions = getUserPermissions(auth.user);
  if (!permissions.canMutateSharedCredentials) {
    return noStoreJson(
      {
        error:
          "Shared Judge Demo profile credentials are protected to keep demo access working for all reviewers.",
        code: "DEMO_ACCOUNT_PROTECTED",
      },
      403
    );
  }

  const rateDecision = await enforceRateLimitRules(
    buildMutationRateLimitRules(auth.user.id),
    { failClosed: false }
  );
  if (!rateDecision.allowed) {
    return noStoreJson(
      {
        error: rateDecision.message ?? "Too many profile updates.",
        code: rateDecision.errorCode ?? "RATE_LIMIT_EXCEEDED",
      },
      429,
      { "Retry-After": String(rateDecision.retryAfterSeconds) }
    );
  }

  const bodyResult = await readBoundedJsonBody(request, MAX_PROFILE_BYTES);
  if (!bodyResult.ok) {
    return noStoreJson(
      { error: bodyResult.message, code: bodyResult.code },
      bodyResult.status
    );
  }

  const parsed = UpdateProfileRequestSchema.safeParse(bodyResult.parsed);
  if (!parsed.success) {
    return noStoreJson(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid full name.",
        code: "VALIDATION_ERROR",
      },
      400
    );
  }

  const { error: upsertErr } = await auth.supabase.from("profiles").upsert(
    {
      id: auth.user.id,
      full_name: parsed.data.fullName,
    },
    { onConflict: "id" }
  );

  if (upsertErr) {
    return noStoreJson(
      { error: "Unable to update profile.", code: "DB_ERROR" },
      500
    );
  }

  // Keep user_metadata synchronized for greeting consistency
  await auth.supabase.auth.updateUser({
    data: { full_name: parsed.data.fullName },
  });

  return noStoreJson({ fullName: parsed.data.fullName });
}
