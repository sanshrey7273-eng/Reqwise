import { NextResponse } from "next/server";
import {
  buildClarificationWorkbook,
  sanitizeExportFilename,
} from "@/lib/export/excel-workbook";
import { ExcelExportPayloadSchema } from "@/lib/validation/export-schema";

const MAX_EXPORT_BODY_BYTES = 180_000;

export async function POST(req: Request) {
  let rawBodyText: string;
  try {
    rawBodyText = await req.text();
  } catch {
    return NextResponse.json(
      { error: { code: "INVALID_BODY", message: "Unable to read export request body." } },
      { status: 400 }
    );
  }

  if (Buffer.byteLength(rawBodyText, "utf8") > MAX_EXPORT_BODY_BYTES) {
    return NextResponse.json(
      { error: { code: "PAYLOAD_TOO_LARGE", message: "Export payload is too large." } },
      { status: 413 }
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawBodyText);
  } catch {
    return NextResponse.json(
      { error: { code: "INVALID_JSON", message: "Invalid JSON payload." } },
      { status: 400 }
    );
  }

  const validated = ExcelExportPayloadSchema.safeParse(parsedJson);
  if (!validated.success) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Workspace export payload failed schema validation.",
        },
      },
      { status: 400 }
    );
  }

  try {
    const workbookBytes = await buildClarificationWorkbook(validated.data);
    const filename = sanitizeExportFilename(validated.data.projectTitle);

    return new NextResponse(Buffer.from(workbookBytes), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store, no-cache, must-revalidate",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "EXPORT_FAILED",
          message: "Unable to generate Excel workbook right now. Please try again.",
        },
      },
      { status: 500 }
    );
  }
}
