const PRIVATE_METADATA_PATTERNS: RegExp[] = [
  /AIza[0-9A-Za-z_-]{20,}/g,
  /sb_secret_[0-9A-Za-z_-]{8,}/g,
  /sb_publishable_[0-9A-Za-z_-]{8,}/g,
  /https?:\/\/[^\s]*\/clarify\/[A-Za-z0-9_-]{12,}/gi,
  /bearer\s+[A-Za-z0-9._-]{16,}/gi,
];

/**
 * Removes non-printable control characters while retaining newlines/tabs and
 * strips accidental secrets or raw share links from exported text.
 */
export function sanitizeExportText(
  input: string | null | undefined,
  options?: { preserveNewlines?: boolean }
): string {
  if (!input) return "";
  const preserveNewlines = options?.preserveNewlines ?? true;
  let cleaned = "";
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if (
      (code >= 32 && code !== 127) ||
      (preserveNewlines && (code === 10 || code === 13)) ||
      code === 9
    ) {
      cleaned += input[i];
    } else if (!preserveNewlines && (code === 10 || code === 13)) {
      cleaned += " ";
    }
  }

  cleaned = cleaned.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  for (const pattern of PRIVATE_METADATA_PATTERNS) {
    cleaned = cleaned.replace(pattern, "[REDACTED]");
  }
  return cleaned.trim();
}

/**
 * Escapes untrusted text for safe GFM Markdown paragraphs / list items:
 * neutralizes HTML tags, raw image injections, leading heading markers inside
 * inline text, and unsafe URL schemes without mangling currency or quotes.
 */
export function escapeMarkdownInline(input: string | null | undefined): string {
  const safe = sanitizeExportText(input, { preserveNewlines: false });
  if (!safe) return "";

  return safe
    .replace(
      /!\[([^\]]*)\]\(((?:[^()]+|\([^()]*\))+)\)/g,
      (_m, alt: string, url: string) => {
        const cleanAlt = alt || "image";
        return `[Image reference: ${cleanAlt} (${sanitizeMarkdownUrl(url)})]`;
      }
    )
    .replace(
      /\[([^\]]+)\]\(((?:[^()]+|\([^()]*\))+)\)/g,
      (_m, label: string, url: string) => {
        const safeUrl = sanitizeMarkdownUrl(url);
        return `${label} (${safeUrl})`;
      }
    )
    .replace(/```/g, "\\`\\`\\`")
    .replace(/`/g, "\\`")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/^(\s*)(#{1,6}\s+)/, "$1\\$2")
    .replace(/\|/g, "\\|")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Escapes user-controlled text inside a GitHub-Flavored Markdown table cell.
 */
export function escapeMarkdownTableCell(
  input: string | null | undefined
): string {
  const safe = sanitizeExportText(input, { preserveNewlines: true });
  if (!safe) return "—";
  const escaped = safe
    .split("\n")
    .map((line) => escapeMarkdownInline(line))
    .filter((line) => line.length > 0)
    .join(" / ");
  return escaped.length > 0 ? escaped : "—";
}

export function sanitizeMarkdownUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return "[invalid-url]";
  if (/^(javascript|vbscript|data|file):/i.test(trimmed)) {
    return "[blocked-url]";
  }
  return trimmed.replace(/[<>()]/g, "");
}

function normAlphaLower(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f]+/g, " ")
    .trim();
}

/**
 * Removes a redundant leading repetition of `title` from `description` so
 * tables and lists present non-overlapping details instead of repeating sentences.
 */
export function extractNonDuplicateDescription(
  title: string,
  description: string | null | undefined
): string {
  const cleanTitle = (title ?? "").trim();
  const cleanDesc = (description ?? "").trim();
  if (!cleanDesc) return "";
  const normT = normAlphaLower(cleanTitle);
  const normD = normAlphaLower(cleanDesc);
  if (!normT || !normD) return cleanDesc;
  if (normD === normT) return "";

  if (normD.startsWith(normT)) {
    const escapedTokens = cleanTitle
      .trim()
      .split(/[^a-zA-Z0-9\u0900-\u097f]+/)
      .filter(Boolean)
      .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    if (escapedTokens.length > 0) {
      const prefixRe = new RegExp(
        `^\\s*${escapedTokens.join("[^a-zA-Z0-9\\u0900-\\u097f]+")}[\\s.:;—\\-–]*`,
        "i"
      );
      const remainder = cleanDesc.replace(prefixRe, "").trim();
      if (!remainder) return "";
      if (remainder.startsWith("(") && /^\([^)]+\)\.?$/.test(remainder)) {
        return "";
      }
      return remainder;
    }
  }
  return cleanDesc;
}

/**
 * Combines a requirement title and description into one clean line without
 * repeating identical or prefix-overlapping sentences.
 */
export function formatDistinctRequirementLine(
  title: string,
  description: string | null | undefined
): string {
  const cleanTitle = (title ?? "").trim();
  const cleanDesc = (description ?? "").trim();
  if (!cleanDesc) return cleanTitle;
  const remainder = extractNonDuplicateDescription(cleanTitle, cleanDesc);
  if (!remainder) {
    return cleanDesc.length >= cleanTitle.length ? cleanDesc : cleanTitle;
  }
  const normT = normAlphaLower(cleanTitle);
  const normD = normAlphaLower(cleanDesc);
  if (normD.startsWith(normT)) {
    return cleanDesc;
  }
  return cleanTitle ? `${cleanTitle}: ${cleanDesc}` : cleanDesc;
}
