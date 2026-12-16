import { NextResponse, type NextRequest } from "next/server";

export type BoundedBodyReadResult =
  | { ok: true; text: string; parsed: unknown }
  | { ok: false; status: 400 | 413; code: string; message: string };

export function verifyJsonContentType(request: NextRequest): NextResponse | null {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.includes("application/json")) {
    return NextResponse.json(
      {
        error: "Content-Type must be application/json.",
        code: "UNSUPPORTED_MEDIA_TYPE",
      },
      {
        status: 415,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }
  return null;
}

function getAllowedOrigins(request: NextRequest): Set<string> {
  const origins = new Set<string>();
  origins.add(request.nextUrl.origin);

  const configuredUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configuredUrl) {
    try {
      origins.add(new URL(configuredUrl).origin);
    } catch {
      // Ignore malformed optional env URL.
    }
  }

  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) {
    origins.add(`https://${vercelUrl.replace(/^https?:\/\//i, "")}`);
  }

  const branchUrl = process.env.VERCEL_BRANCH_URL?.trim();
  if (branchUrl) {
    origins.add(`https://${branchUrl.replace(/^https?:\/\//i, "")}`);
  }

  const prodUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (prodUrl) {
    origins.add(`https://${prodUrl.replace(/^https?:\/\//i, "")}`);
  }

  return origins;
}

/**
 * Validates that browser-initiated state-changing/costly requests originate
 * from a trusted same-origin context, defending against cross-site CSRF/abuse.
 */
export function verifySameOriginRequest(request: NextRequest): NextResponse | null {
  const fetchSite = request.headers.get("sec-fetch-site")?.toLowerCase();
  if (fetchSite === "cross-site") {
    return NextResponse.json(
      {
        error: "Cross-site requests are not permitted.",
        code: "CROSS_ORIGIN_FORBIDDEN",
      },
      {
        status: 403,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }

  const originHeader = request.headers.get("origin");
  if (originHeader !== null) {
    if (originHeader === "null") {
      return NextResponse.json(
        {
          error: "Invalid request origin.",
          code: "CROSS_ORIGIN_FORBIDDEN",
        },
        {
          status: 403,
          headers: { "Cache-Control": "no-store" },
        }
      );
    }

    const allowed = getAllowedOrigins(request);
    try {
      const normalizedOrigin = new URL(originHeader).origin;
      if (!allowed.has(normalizedOrigin)) {
        return NextResponse.json(
          {
            error: "Cross-origin requests are not permitted.",
            code: "CROSS_ORIGIN_FORBIDDEN",
          },
          {
            status: 403,
            headers: { "Cache-Control": "no-store" },
          }
        );
      }
    } catch {
      return NextResponse.json(
        {
          error: "Malformed request origin header.",
          code: "CROSS_ORIGIN_FORBIDDEN",
        },
        {
          status: 403,
          headers: { "Cache-Control": "no-store" },
        }
      );
    }
  }

  return null;
}

/**
 * Streams and bounds JSON request body reading without trusting Content-Length
 * or buffering unbounded payloads into memory.
 */
export async function readBoundedJsonBody(
  request: NextRequest,
  maxBytes: number
): Promise<BoundedBodyReadResult> {
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const declared = Number.parseInt(contentLengthHeader, 10);
    if (Number.isFinite(declared) && declared > maxBytes) {
      return {
        ok: false,
        status: 413,
        code: "PAYLOAD_TOO_LARGE",
        message: "Request payload exceeds the maximum allowed size.",
      };
    }
  }

  if (!request.body) {
    return {
      ok: false,
      status: 400,
      code: "INVALID_BODY",
      message: "Request body is required.",
    };
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;

      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        try {
          await reader.cancel();
        } catch {
          // Ignore stream cancel errors.
        }
        return {
          ok: false,
          status: 413,
          code: "PAYLOAD_TOO_LARGE",
          message: "Request payload exceeds the maximum allowed size.",
        };
      }
      chunks.push(value);
    }
  } catch {
    return {
      ok: false,
      status: 400,
      code: "INVALID_BODY",
      message: "Unable to read request body.",
    };
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  const text = new TextDecoder("utf-8", { fatal: false }).decode(combined);
  if (!text.trim()) {
    return {
      ok: false,
      status: 400,
      code: "INVALID_JSON",
      message: "Request body must be valid JSON.",
    };
  }

  try {
    const parsed: unknown = JSON.parse(text);
    return { ok: true, text, parsed };
  } catch {
    return {
      ok: false,
      status: 400,
      code: "INVALID_JSON",
      message: "Request body must be valid JSON.",
    };
  }
}
