import { NextResponse, type NextRequest } from "next/server";
import { runAnalysisPipeline } from "@/lib/ai/analyze";
import { generateStructuredAnalysisWithGemini } from "@/lib/ai/client";
import {
  checkLocalRateLimit,
  MAX_RAW_BODY_BYTES,
  toSafeApiError,
  validateAnalyzeInput,
} from "@/lib/security/input-validation";

function getClientIdentifier(request: NextRequest): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) return firstIp;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp || "local-dev";
}

function jsonError(
  status: number,
  code: string,
  error: string,
  extraHeaders?: HeadersInit
): NextResponse {
  return NextResponse.json(
    { error, code },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        ...extraHeaders,
      },
    }
  );
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  // 1. Local Phase 1 rate limiting
  const clientKey = getClientIdentifier(request);
  const rateCheck = checkLocalRateLimit(clientKey);
  if (!rateCheck.allowed) {
    return jsonError(
      429,
      "RATE_LIMIT_EXCEEDED",
      "Too many analysis requests. Please wait before trying again.",
      { "Retry-After": String(rateCheck.retryAfterSeconds) }
    );
  }

  // 2. Hard body byte size limit check
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const declaredBytes = Number.parseInt(contentLengthHeader, 10);
    if (Number.isFinite(declaredBytes) && declaredBytes > MAX_RAW_BODY_BYTES) {
      return jsonError(
        413,
        "PAYLOAD_TOO_LARGE",
        "Request payload exceeds the maximum allowed size."
      );
    }
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return jsonError(400, "INVALID_BODY", "Unable to read request body.");
  }

  if (Buffer.byteLength(rawText, "utf8") > MAX_RAW_BODY_BYTES) {
    return jsonError(
      413,
      "PAYLOAD_TOO_LARGE",
      "Request payload exceeds the maximum allowed size."
    );
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawText);
  } catch {
    return jsonError(400, "INVALID_JSON", "Request body must be valid JSON.");
  }

  // 3. Strict input validation & prompt-injection inspection
  const validation = validateAnalyzeInput(parsedBody);
  if (!validation.ok) {
    return jsonError(validation.status, validation.code, validation.message);
  }

  // 4. Execute Gemini analysis + deterministic verification pipeline
  try {
    const result = await runAnalysisPipeline(validation.request, {
      projectTitle: validation.projectTitle,
      initialWarnings: validation.warnings,
      provider: (reqText, title) =>
        generateStructuredAnalysisWithGemini(reqText, title),
    });

    return NextResponse.json(result, {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    const safeError = toSafeApiError(err);
    return jsonError(safeError.status, safeError.code, safeError.error);
  }
}
