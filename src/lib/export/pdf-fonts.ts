import "server-only";

import fs from "node:fs";
import path from "node:path";

export type PdfFontWeight = "regular" | "semibold" | "bold" | "italic";
export type PdfRegisteredFontName =
  | "NotoRegular"
  | "NotoSemiBold"
  | "NotoBold"
  | "NotoItalic"
  | "NotoDevaRegular"
  | "NotoDevaBold";

export interface PdfScriptRun {
  text: string;
  font: PdfRegisteredFontName;
}

let cachedFontBuffers: Record<PdfRegisteredFontName, Buffer> | null = null;

function readBundledFont(filePath: string): Buffer {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Required Reqwise PDF font file is missing: ${filePath}`);
  }
  return fs.readFileSync(filePath);
}

export function loadPdfFontBuffers(): Record<PdfRegisteredFontName, Buffer> {
  if (cachedFontBuffers) {
    return cachedFontBuffers;
  }

  // Static literal paths scoped strictly to @expo-google-fonts so Next.js/Vercel
  // traces only these 6 TTF font files rather than the entire workspace root.
  const buffers: Record<PdfRegisteredFontName, Buffer> = {
    NotoRegular: readBundledFont(
      path.join(
        process.cwd(),
        "node_modules/@expo-google-fonts/noto-sans/400Regular/NotoSans_400Regular.ttf"
      )
    ),
    NotoSemiBold: readBundledFont(
      path.join(
        process.cwd(),
        "node_modules/@expo-google-fonts/noto-sans/600SemiBold/NotoSans_600SemiBold.ttf"
      )
    ),
    NotoBold: readBundledFont(
      path.join(
        process.cwd(),
        "node_modules/@expo-google-fonts/noto-sans/700Bold/NotoSans_700Bold.ttf"
      )
    ),
    NotoItalic: readBundledFont(
      path.join(
        process.cwd(),
        "node_modules/@expo-google-fonts/noto-sans/400Regular_Italic/NotoSans_400Regular_Italic.ttf"
      )
    ),
    NotoDevaRegular: readBundledFont(
      path.join(
        process.cwd(),
        "node_modules/@expo-google-fonts/noto-sans-devanagari/400Regular/NotoSansDevanagari_400Regular.ttf"
      )
    ),
    NotoDevaBold: readBundledFont(
      path.join(
        process.cwd(),
        "node_modules/@expo-google-fonts/noto-sans-devanagari/700Bold/NotoSansDevanagari_700Bold.ttf"
      )
    ),
  };

  cachedFontBuffers = buffers;
  return buffers;
}

export function registerPdfFonts(doc: PDFKit.PDFDocument): void {
  const buffers = loadPdfFontBuffers();
  for (const [name, buffer] of Object.entries(buffers)) {
    doc.registerFont(name, buffer);
  }
  doc.font("NotoRegular");
}

function isDevanagariCodePoint(cp: number): boolean {
  return (
    (cp >= 0x0900 && cp <= 0x097f) || // Devanagari
    (cp >= 0xa8e0 && cp <= 0xa8ff) || // Devanagari Extended
    (cp >= 0x1cd0 && cp <= 0x1cff) // Vedic Extensions
  );
}

/**
 * Normalizes Unicode to NFC, strips invisible variation selectors / zero-width chars,
 * maps common status/UI emojis cleanly to safe printable equivalents so no missing-glyph
 * tofu boxes appear, and breaks extra-long unbroken tokens (like URLs/IDs) cleanly.
 */
export function normalizeTextForPdf(
  raw: string | null | undefined,
  options?: { trim?: boolean }
): string {
  if (!raw) return "";
  let s = raw.normalize("NFC");

  // Map high-signal emoji/symbols to crisp text/ASCII alternatives before stripping unsupported ranges
  s = s
    .replace(/[\uFE0E\uFE0F\u200B-\u200D\u2060\uFEFF]/g, "")
    .replace(/\u2705|\u2714/g, "[Confirmed]")
    .replace(/\u26A0/g, "[Warning]")
    .replace(/\u274C|\u2716/g, "[X]")
    .replace(/\u{1F512}/gu, "[Private]")
    .replace(/\u{1F4C4}/gu, "[Brief]")
    .replace(/\u{1F680}/gu, "");

  // Replace supplementary-plane emojis / pictographs that NotoSans / Devanagari lack
  let cleaned = "";
  for (const ch of s) {
    const cp = ch.codePointAt(0) ?? 0;
    if (cp > 0xffff) {
      // Skip astral pictographs/emojis cleanly so no tofu boxes render
      continue;
    }
    if (
      (cp >= 0x2600 && cp <= 0x27bf && cp !== 0x2713) ||
      (cp >= 0xe000 && cp <= 0xf8ff)
    ) {
      continue;
    }
    cleaned += ch;
  }

  const collapsed = cleaned
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n");
  return options?.trim === false ? collapsed : collapsed.trim();
}

/**
 * Inserts invisible break markers inside ultra-long unbroken tokens (e.g. URLs, hashes)
 * so PdfLayoutEngine can wrap them cleanly at delimiters without adding spaces inline.
 */
export function insertSoftTokenBreaks(
  text: string,
  maxTokenLen = 28
): string {
  return text.replace(/\S{29,}/g, (token) => {
    const brokenAtPunct = token.replace(/([/?&_=.-])(?=\S)/g, "$1\u200B");
    const parts = brokenAtPunct.split("\u200B");
    const out: string[] = [];
    for (const part of parts) {
      if (part.length <= maxTokenLen) {
        out.push(part);
      } else {
        for (let i = 0; i < part.length; i += maxTokenLen) {
          out.push(part.slice(i, i + maxTokenLen));
        }
      }
    }
    return out.join("\u200B");
  });
}

function getBaseLatinFont(weight: PdfFontWeight): PdfRegisteredFontName {
  switch (weight) {
    case "bold":
      return "NotoBold";
    case "semibold":
      return "NotoSemiBold";
    case "italic":
      return "NotoItalic";
    default:
      return "NotoRegular";
  }
}

function getDevaFont(weight: PdfFontWeight): PdfRegisteredFontName {
  return weight === "bold" || weight === "semibold"
    ? "NotoDevaBold"
    : "NotoDevaRegular";
}

/**
 * Splits a normalized line into contiguous script runs (Devanagari vs NotoSans)
 * so Hindi/Marathi words shape properly with NotoSansDevanagari while currency (`₹`),
 * numbers, accents, and English render crisp in NotoSans.
 */
export function splitTextIntoScriptRuns(
  rawText: string,
  weight: PdfFontWeight = "regular"
): PdfScriptRun[] {
  const normalized = normalizeTextForPdf(rawText, { trim: false });
  if (!normalized) return [];

  const latinFont = getBaseLatinFont(weight);
  const devaFont = getDevaFont(weight);

  const runs: PdfScriptRun[] = [];
  let currentFont: PdfRegisteredFontName | null = null;
  let buffer = "";

  const chars = Array.from(normalized);
  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    const cp = ch.codePointAt(0) ?? 0;

    let targetFont: PdfRegisteredFontName;
    if (isDevanagariCodePoint(cp)) {
      targetFont = devaFont;
    } else if (
      (ch === " " || ch === "\t") &&
      currentFont === devaFont &&
      i + 1 < chars.length &&
      isDevanagariCodePoint(chars[i + 1].codePointAt(0) ?? 0)
    ) {
      // Keep spaces inside consecutive Devanagari sentences on the same font run
      targetFont = devaFont;
    } else {
      targetFont = latinFont;
    }

    if (currentFont === null) {
      currentFont = targetFont;
      buffer = ch;
    } else if (targetFont === currentFont) {
      buffer += ch;
    } else {
      runs.push({ text: buffer, font: currentFont });
      currentFont = targetFont;
      buffer = ch;
    }
  }

  if (buffer.length > 0 && currentFont !== null) {
    runs.push({ text: buffer, font: currentFont });
  }

  return runs;
}
