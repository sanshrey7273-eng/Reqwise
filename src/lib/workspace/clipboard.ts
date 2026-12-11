export interface ClipboardCopyResult {
  ok: boolean;
  text: string;
  error?: string;
}

export async function copyTextToClipboard(
  text: string
): Promise<ClipboardCopyResult> {
  if (!text) {
    return {
      ok: false,
      text,
      error: "Nothing available to copy.",
    };
  }

  if (
    typeof navigator === "undefined" ||
    !navigator.clipboard ||
    typeof navigator.clipboard.writeText !== "function"
  ) {
    return {
      ok: false,
      text,
      error:
        "Clipboard access is unavailable in this browser context. Copy from the fallback box below.",
    };
  }

  try {
    await navigator.clipboard.writeText(text);
    return { ok: true, text };
  } catch {
    return {
      ok: false,
      text,
      error:
        "Browser denied clipboard permission. Copy manually from the fallback box below.",
    };
  }
}
