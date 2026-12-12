import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { getVerifiedServerUser } from "@/lib/supabase/server";
import {
  listUserProjects,
  saveProjectAnalysisAtomically,
} from "@/lib/supabase/projects";
import { SaveProjectRequestSchema } from "@/lib/validation/project-schema";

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

  const parsed = SaveProjectRequestSchema.safeParse(body);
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
