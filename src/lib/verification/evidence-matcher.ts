export interface TextSpan {
  start: number;
  end: number;
}

export interface EvidenceMatchResult {
  matched: boolean;
  matchType: "exact" | "normalized" | "none";
  evidenceQuote: string | null;
  evidenceStart: number | null;
  evidenceEnd: number | null;
}

function normalizeCharForMatch(ch: string): string {
  switch (ch) {
    case "\u2018":
    case "\u2019":
    case "\u201A":
    case "\u201B":
      return "'";
    case "\u201C":
    case "\u201D":
    case "\u201E":
    case "\u201F":
      return '"';
    case "\u2013":
    case "\u2014":
      return "-";
    case "\u00A0":
      return " ";
    default:
      return ch;
  }
}

interface FoldedTextIndex {
  folded: string;
  origStarts: number[];
  origEnds: number[];
}

function buildFoldedIndex(source: string): FoldedTextIndex {
  const chars: string[] = [];
  const origStarts: number[] = [];
  const origEnds: number[] = [];

  for (let i = 0; i < source.length; ) {
    const cp = source.codePointAt(i);
    if (cp === undefined) break;
    const rawChar = String.fromCodePoint(cp);
    const step = rawChar.length;
    const normalized = normalizeCharForMatch(rawChar).toLowerCase();

    for (let j = 0; j < normalized.length; j += 1) {
      chars.push(normalized[j] ?? "");
      origStarts.push(i);
      origEnds.push(i + step);
    }
    i += step;
  }

  return {
    folded: chars.join(""),
    origStarts,
    origEnds,
  };
}

function normalizeQuery(query: string): string {
  let out = "";
  for (let i = 0; i < query.length; ) {
    const cp = query.codePointAt(i);
    if (cp === undefined) break;
    const rawChar = String.fromCodePoint(cp);
    out += normalizeCharForMatch(rawChar).toLowerCase();
    i += rawChar.length;
  }
  return out;
}

function spansOverlap(a: TextSpan, b: TextSpan): boolean {
  return a.start < b.end && b.start < a.end;
}

function pickBestOccurrence(
  candidates: TextSpan[],
  usedSpans: TextSpan[]
): TextSpan | null {
  if (candidates.length === 0) return null;
  const unused = candidates.find(
    (candidate) => !usedSpans.some((used) => spansOverlap(candidate, used))
  );
  return unused ?? candidates[0] ?? null;
}

function findExactOccurrences(source: string, query: string): TextSpan[] {
  const spans: TextSpan[] = [];
  let fromIndex = 0;
  while (fromIndex <= source.length - query.length) {
    const idx = source.indexOf(query, fromIndex);
    if (idx === -1) break;
    spans.push({ start: idx, end: idx + query.length });
    fromIndex = idx + 1;
  }
  return spans;
}

function stripOuterQuotes(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length >= 2) {
    const first = trimmed[0];
    const last = trimmed[trimmed.length - 1];
    if (
      (first === '"' && last === '"') ||
      (first === "'" && last === "'") ||
      (first === "“" && last === "”") ||
      (first === "‘" && last === "’")
    ) {
      return trimmed.slice(1, -1).trim();
    }
  }
  return trimmed;
}

function hasAlphanumericContent(value: string): boolean {
  return /[\p{L}\p{N}]/u.test(value);
}

/**
 * Verifies a quoted evidence phrase against the untouched originalRequest,
 * supporting repeated phrases, Unicode characters, and original casing preservation.
 */
export function matchEvidenceQuote(
  originalRequest: string,
  rawQuote: string | null | undefined,
  usedSpans: TextSpan[] = []
): EvidenceMatchResult {
  if (!rawQuote || !originalRequest) {
    return {
      matched: false,
      matchType: "none",
      evidenceQuote: null,
      evidenceStart: null,
      evidenceEnd: null,
    };
  }

  const candidateQuotes = [rawQuote];
  const stripped = stripOuterQuotes(rawQuote);
  if (stripped && stripped !== rawQuote) {
    candidateQuotes.push(stripped);
  }
  const trimmedEdgePunct = stripped.replace(/^[.,;:!?\s]+|[.,;:!?\s]+$/g, "");
  if (trimmedEdgePunct && !candidateQuotes.includes(trimmedEdgePunct)) {
    candidateQuotes.push(trimmedEdgePunct);
  }

  // 1. Exact substring matching
  for (const query of candidateQuotes) {
    if (query.length < 2 || !hasAlphanumericContent(query)) continue;
    const exactMatches = findExactOccurrences(originalRequest, query);
    const chosen = pickBestOccurrence(exactMatches, usedSpans);
    if (chosen) {
      return {
        matched: true,
        matchType: "exact",
        evidenceQuote: originalRequest.slice(chosen.start, chosen.end),
        evidenceStart: chosen.start,
        evidenceEnd: chosen.end,
      };
    }
  }

  // 2. Unicode-safe case-insensitive and smart-punctuation normalized matching
  const foldedIndex = buildFoldedIndex(originalRequest);
  for (const query of candidateQuotes) {
    if (query.length < 2 || !hasAlphanumericContent(query)) continue;
    const foldedQuery = normalizeQuery(query);
    if (foldedQuery.length < 2) continue;

    const foldedMatches = findExactOccurrences(foldedIndex.folded, foldedQuery);
    const mappedSpans: TextSpan[] = [];
    for (const fm of foldedMatches) {
      const start = foldedIndex.origStarts[fm.start];
      const end = foldedIndex.origEnds[fm.end - 1];
      if (start !== undefined && end !== undefined && end > start) {
        mappedSpans.push({ start, end });
      }
    }

    const chosen = pickBestOccurrence(mappedSpans, usedSpans);
    if (chosen) {
      return {
        matched: true,
        matchType: "normalized",
        evidenceQuote: originalRequest.slice(chosen.start, chosen.end),
        evidenceStart: chosen.start,
        evidenceEnd: chosen.end,
      };
    }
  }

  return {
    matched: false,
    matchType: "none",
    evidenceQuote: null,
    evidenceStart: null,
    evidenceEnd: null,
  };
}
