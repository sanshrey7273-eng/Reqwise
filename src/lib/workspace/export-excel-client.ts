import type { ExcelExportPayload } from "@/lib/validation/export-schema";

export type ExcelExportClientResult =
  | { ok: true; filename: string }
  | { ok: false; message: string };

function extractFilenameFromHeader(header: string | null): string | null {
  if (!header) return null;
  const match = header.match(/filename="([^"]+)"/i);
  return match?.[1] ?? null;
}

export async function exportWorkspaceToExcel(
  payload: ExcelExportPayload
): Promise<ExcelExportClientResult> {
  try {
    const res = await fetch("/api/export/excel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      let message = "Unable to generate Excel workbook. Please try again.";
      try {
        const errBody = (await res.json()) as {
          error?: { message?: string };
        };
        if (errBody?.error?.message) {
          message = errBody.error.message;
        }
      } catch {
        // Ignore parse failures on non-JSON responses.
      }
      return { ok: false, message };
    }

    const blob = await res.blob();
    if (blob.size === 0) {
      return {
        ok: false,
        message: "Generated Excel file was empty. Please try again.",
      };
    }

    const filename =
      extractFilenameFromHeader(res.headers.get("content-disposition")) ??
      "Reqwise_Project_Client_Clarification.xlsx";

    const objectUrl = URL.createObjectURL(blob);
    try {
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = filename;
      anchor.style.display = "none";
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
    } finally {
      // Allow browser download dispatch before revoking object URL.
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    }

    return { ok: true, filename };
  } catch {
    return {
      ok: false,
      message: "Network error while exporting Excel workbook. Please try again.",
    };
  }
}
