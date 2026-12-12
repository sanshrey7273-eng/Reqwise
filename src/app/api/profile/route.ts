import { NextResponse, type NextRequest } from "next/server";
import { getVerifiedServerUser } from "@/lib/supabase/server";
import { UpdateProfileRequestSchema } from "@/lib/validation/project-schema";

function noStoreJson(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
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
  const auth = await getVerifiedServerUser();
  if (!auth) {
    return noStoreJson(
      { error: "Authentication required.", code: "UNAUTHORIZED" },
      401
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return noStoreJson(
      { error: "Request body must be valid JSON.", code: "INVALID_JSON" },
      400
    );
  }

  const parsed = UpdateProfileRequestSchema.safeParse(body);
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
