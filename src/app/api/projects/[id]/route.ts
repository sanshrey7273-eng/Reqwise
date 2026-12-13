import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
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
import {
  deleteUserProject,
  getSavedProjectById,
  renameUserProject,
} from "@/lib/supabase/projects";
import {
  RenameProjectRequestSchema,
  UuidSchema,
} from "@/lib/validation/project-schema";

const MAX_SMALL_MUTATION_BYTES = 8 * 1024;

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

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const auth = await getVerifiedServerUser();
  if (!auth) {
    return noStoreJson(
      { error: "Authentication required.", code: "UNAUTHORIZED" },
      401
    );
  }

  const { id } = await context.params;
  if (!UuidSchema.safeParse(id).success) {
    return noStoreJson(
      { error: "Invalid project ID.", code: "INVALID_ID" },
      400
    );
  }

  try {
    const project = await getSavedProjectById(auth.supabase, id);
    if (!project) {
      return noStoreJson(
        { error: "Project not found.", code: "NOT_FOUND" },
        404
      );
    }
    return noStoreJson({ project }, 200);
  } catch {
    return noStoreJson(
      { error: "Unable to retrieve project.", code: "DB_ERROR" },
      500
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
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

  const { id } = await context.params;
  if (!UuidSchema.safeParse(id).success) {
    return noStoreJson(
      { error: "Invalid project ID.", code: "INVALID_ID" },
      400
    );
  }

  const rateDecision = await enforceRateLimitRules(
    buildMutationRateLimitRules(auth.user.id),
    { failClosed: false }
  );
  if (!rateDecision.allowed) {
    return noStoreJson(
      {
        error: rateDecision.message ?? "Too many requests.",
        code: rateDecision.errorCode ?? "RATE_LIMIT_EXCEEDED",
      },
      429,
      { "Retry-After": String(rateDecision.retryAfterSeconds) }
    );
  }

  const bodyResult = await readBoundedJsonBody(request, MAX_SMALL_MUTATION_BYTES);
  if (!bodyResult.ok) {
    return noStoreJson(
      { error: bodyResult.message, code: bodyResult.code },
      bodyResult.status
    );
  }

  const parsed = RenameProjectRequestSchema.safeParse(bodyResult.parsed);
  if (!parsed.success) {
    return noStoreJson(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid project title.",
        code: "VALIDATION_ERROR",
      },
      400
    );
  }

  try {
    const updated = await renameUserProject(auth.supabase, id, parsed.data.title);
    if (!updated) {
      return noStoreJson(
        { error: "Project not found.", code: "NOT_FOUND" },
        404
      );
    }
    revalidatePath("/dashboard");
    revalidatePath(`/workspace/${id}`);
    return noStoreJson({ project: updated }, 200);
  } catch {
    return noStoreJson(
      { error: "Unable to rename project.", code: "DB_ERROR" },
      500
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const originReject = verifySameOriginRequest(request);
  if (originReject) return originReject;

  const auth = await getVerifiedServerUser();
  if (!auth) {
    return noStoreJson(
      { error: "Authentication required.", code: "UNAUTHORIZED" },
      401
    );
  }

  const { id } = await context.params;
  if (!UuidSchema.safeParse(id).success) {
    return noStoreJson(
      { error: "Invalid project ID.", code: "INVALID_ID" },
      400
    );
  }

  const rateDecision = await enforceRateLimitRules(
    buildMutationRateLimitRules(auth.user.id),
    { failClosed: false }
  );
  if (!rateDecision.allowed) {
    return noStoreJson(
      {
        error: rateDecision.message ?? "Too many requests.",
        code: rateDecision.errorCode ?? "RATE_LIMIT_EXCEEDED",
      },
      429,
      { "Retry-After": String(rateDecision.retryAfterSeconds) }
    );
  }

  try {
    const deleted = await deleteUserProject(auth.supabase, id);
    if (!deleted) {
      return noStoreJson(
        { error: "Project not found.", code: "NOT_FOUND" },
        404
      );
    }
    revalidatePath("/dashboard");
    revalidatePath(`/workspace/${id}`);
    return noStoreJson({ deleted: true, id }, 200);
  } catch {
    return noStoreJson(
      { error: "Unable to delete project.", code: "DB_ERROR" },
      500
    );
  }
}
