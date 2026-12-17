const MAX_SLUG_CHARS = 56;

export function buildExportBaseSlug(rawTitle: string | undefined | null): string {
  const cleaned = (rawTitle ?? "").trim();
  const base = cleaned.length > 0 ? cleaned : "Untitled_Project";
  const asciiOnly = base
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "");
  const safe = asciiOnly
    .replace(/[^\x20-\x7E]/g, "")
    .replace(/[\s]+/g, "_")
    .replace(/[^A-Za-z0-9_-]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^[_-]+|[_-]+$/g, "")
    .slice(0, MAX_SLUG_CHARS);

  return safe.length > 0 ? safe : "Untitled_Project";
}

export function formatExportDateStamp(exportedAtIso?: string): string {
  const parsed = exportedAtIso ? new Date(exportedAtIso) : new Date();
  const safeDate = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  return safeDate.toISOString().slice(0, 10);
}

export function buildDocumentExportFilename(
  rawTitle: string | undefined | null,
  extension: "pdf" | "md" | "xlsx",
  exportedAtIso?: string
): string {
  const slug = buildExportBaseSlug(rawTitle);
  const dateStamp = formatExportDateStamp(exportedAtIso);
  if (extension === "xlsx") {
    return `Reqwise_${slug}_Client_Clarification_${dateStamp}.xlsx`;
  }
  return `Reqwise_${slug}_Project_Brief_${dateStamp}.${extension}`;
}
