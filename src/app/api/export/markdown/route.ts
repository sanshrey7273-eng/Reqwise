import { NextResponse, type NextRequest } from "next/server";
import { buildProjectMarkdown } from "@/lib/export/markdown-exporter";
import {
  jsonDocumentExportError,
  resolveAuthorizedDocumentExport,
} from "@/lib/export/resolve-export-payload";
import { logSafeOperationalEvent } from "@/lib/security/safe-logger";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const resolved = await resolveAuthorizedDocumentExport(req, "markdown");
  if (!resolved.ok) {
    return resolved.response;
  }

  try {
    const markdown = buildProjectMarkdown(resolved.document);
    const bytes = Buffer.from(markdown, "utf8");

    logSafeOperationalEvent({
      event: "api.export.markdown",
      requestId: resolved.requestId,
      status: 200,
      durationMs: Date.now() - resolved.startedAt,
    });

    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="${resolved.filename}"`,
        "Content-Length": String(bytes.byteLength),
        "Cache-Control": "private, no-store, no-cache, must-revalidate",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
      },
    });
  } catch {
    logSafeOperationalEvent({
      event: "api.export.markdown",
      requestId: resolved.requestId,
      status: 500,
      durationMs: Date.now() - resolved.startedAt,
      errorCode: "MARKDOWN_EXPORT_FAILED",
    });
    return jsonDocumentExportError(
      500,
      "MARKDOWN_EXPORT_FAILED",
      "Unable to generate Markdown Project Brief right now. Please try again."
    );
  }
}
