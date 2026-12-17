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
  listUserProjects,
  saveProjectAnalysisAtomically,
} from "@/lib/supabase/projects";
import { SaveProjectRequestSchema } from "@/lib/validation/project-schema";

const MAX_PROJECT_SAVE_BYTES = 384 * 1024;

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

  try {
    const projects = await listUserProjects(auth.supabase, auth.user.id);
    return noStoreJson({ projects }, 200);
  } catch {
    return noStoreJson(
      { error: "Unable to load saved projects.", code: "DB_ERROR" },
      500
    );
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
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

  const rateDecision = await enforceRateLimitRules(
    buildMutationRateLimitRules(auth.user.id),
    { failClosed: false }
  );
  if (!rateDecision.allowed) {
    return noStoreJson(
      {
        error: rateDecision.message ?? "Too many save requests.",
        code: rateDecision.errorCode ?? "RATE_LIMIT_EXCEEDED",
      },
      429,
      { "Retry-After": String(rateDecision.retryAfterSeconds) }
    );
  }

  const bodyResult = await readBoundedJsonBody(request, MAX_PROJECT_SAVE_BYTES);
  if (!bodyResult.ok) {
    return noStoreJson(
      { error: bodyResult.message, code: bodyResult.code },
      bodyResult.status
    );
  }

  const parsed = SaveProjectRequestSchema.safeParse(bodyResult.parsed);
  if (!parsed.success) {
    return noStoreJson(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid project payload.",
        code: "VALIDATION_ERROR",
      },
      400
    );
  }

  try {
    const projectId = await saveProjectAnalysisAtomically(
      auth.supabase,
      parsed.data
    );
    revalidatePath("/dashboard");
    revalidatePath(`/workspace/${projectId}`);
    return noStoreJson({ projectId }, parsed.data.projectId ? 200 : 201);
  } catch (err) {
    const message =
      err instanceof Error && err.message.includes("access denied")
        ? "Project not found or access denied."
        : "Failed to save project. Please try again.";
    const status = message.includes("access denied") ? 404 : 500;
    return noStoreJson({ error: message, code: "SAVE_FAILED" }, status);
  }
}
