import { NextResponse, type NextRequest } from "next/server";
import { generateProjectPdfBuffer } from "@/lib/export/pdf-exporter";
import {
  jsonDocumentExportError,
  resolveAuthorizedDocumentExport,
} from "@/lib/export/resolve-export-payload";
import { logSafeOperationalEvent } from "@/lib/security/safe-logger";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const resolved = await resolveAuthorizedDocumentExport(req, "pdf");
  if (!resolved.ok) {
    return resolved.response;
  }

  try {
    const pdfBuffer = await generateProjectPdfBuffer(resolved.document);

    logSafeOperationalEvent({
      event: "api.export.pdf",
      requestId: resolved.requestId,
      status: 200,
      durationMs: Date.now() - resolved.startedAt,
    });

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${resolved.filename}"`,
        "Content-Length": String(pdfBuffer.byteLength),
        "Cache-Control": "private, no-store, no-cache, must-revalidate",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
      },
    });
  } catch {
    logSafeOperationalEvent({
      event: "api.export.pdf",
      requestId: resolved.requestId,
      status: 500,
      durationMs: Date.now() - resolved.startedAt,
      errorCode: "PDF_EXPORT_FAILED",
    });
    return jsonDocumentExportError(
      500,
      "PDF_EXPORT_FAILED",
      "Unable to generate PDF Project Brief right now. Please try again."
    );
  }
}
