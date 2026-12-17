"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ChevronDown,
  Copy,
  Download,
  Eye,
  FileCode2,
  FileDown,
  FileSpreadsheet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface ExportMenuProps {
  isExporting: boolean;
  activeExportKind: "pdf" | "markdown" | "excel" | null;
  copiedMarkdown: boolean;
  onDownloadPdf: () => void;
  onDownloadMarkdown: () => void;
  onCopyMarkdown: () => void;
  onDownloadExcel: () => void;
  onOpenPreview: () => void;
}

export interface MenuCoords {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
}

const VIEWPORT_PADDING = 8;
const MENU_GAP = 8;
const FALLBACK_MENU_HEIGHT = 320;

export function computeExportMenuCoords(params: {
  triggerRect: Pick<DOMRect, "top" | "bottom" | "left" | "right">;
  viewportWidth: number;
  viewportHeight: number;
  measuredMenuHeight?: number;
}): MenuCoords {
  const {
    triggerRect,
    viewportWidth,
    viewportHeight,
    measuredMenuHeight = FALLBACK_MENU_HEIGHT,
  } = params;

  const availableWidth = Math.max(160, viewportWidth - VIEWPORT_PADDING * 2);
  const desiredWidth = Math.min(288, availableWidth);
  const maxLeft = Math.max(
    VIEWPORT_PADDING,
    viewportWidth - desiredWidth - VIEWPORT_PADDING
  );
  // Align right edge with trigger when space allows, otherwise clamp strictly inside viewport
  const alignedRightLeft = triggerRect.right - desiredWidth;
  const preferredLeft =
    alignedRightLeft >= VIEWPORT_PADDING ? alignedRightLeft : triggerRect.left;
  const left = Math.max(VIEWPORT_PADDING, Math.min(preferredLeft, maxLeft));

  const maxHeight = Math.max(140, viewportHeight - VIEWPORT_PADDING * 2);
  const effectiveHeight = Math.min(
    Math.max(140, measuredMenuHeight),
    maxHeight
  );
  const maxTop = Math.max(
    VIEWPORT_PADDING,
    viewportHeight - VIEWPORT_PADDING - effectiveHeight
  );

  const belowTop = triggerRect.bottom + MENU_GAP;
  const aboveTop = triggerRect.top - effectiveHeight - MENU_GAP;
  const spaceBelow = viewportHeight - VIEWPORT_PADDING - belowTop;
  const spaceAbove = triggerRect.top - MENU_GAP - VIEWPORT_PADDING;

  let preferredTop = belowTop;
  if (spaceBelow < effectiveHeight && spaceAbove > spaceBelow) {
    preferredTop = aboveTop;
  }

  const top = Math.max(VIEWPORT_PADDING, Math.min(preferredTop, maxTop));

  return {
    top,
    left,
    width: desiredWidth,
    maxHeight,
  };
}

export function ExportMenu({
  isExporting,
  activeExportKind,
  copiedMarkdown,
  onDownloadPdf,
  onDownloadMarkdown,
  onCopyMarkdown,
  onDownloadExcel,
  onOpenPreview,
}: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<MenuCoords | null>(null);
  const triggerWrapRef = useRef<HTMLDivElement>(null);
  const portalMenuRef = useRef<HTMLDivElement>(null);

  function computeMenuCoords(): MenuCoords | null {
    const el = triggerWrapRef.current;
    if (!el || typeof window === "undefined") return null;
    const rect = el.getBoundingClientRect();
    const measuredHeight =
      portalMenuRef.current?.getBoundingClientRect().height ||
      portalMenuRef.current?.offsetHeight ||
      FALLBACK_MENU_HEIGHT;
    return computeExportMenuCoords({
      triggerRect: rect,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      measuredMenuHeight: measuredHeight,
    });
  }

  useEffect(() => {
    if (!open) return undefined;

    const updatePosition = () => {
      const next = computeMenuCoords();
      if (next) setCoords(next);
    };

    const rafId = window.requestAnimationFrame(updatePosition);
    const resizeObserver =
      typeof ResizeObserver !== "undefined" && portalMenuRef.current
        ? new ResizeObserver(updatePosition)
        : null;
    if (resizeObserver && portalMenuRef.current) {
      resizeObserver.observe(portalMenuRef.current);
    }

    function handleOutsideClick(event: MouseEvent) {
      const target = event.target as Node;
      if (
        triggerWrapRef.current?.contains(target) ||
        portalMenuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    window.visualViewport?.addEventListener("resize", updatePosition);
    window.visualViewport?.addEventListener("scroll", updatePosition);
    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      document.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
      window.visualViewport?.removeEventListener("resize", updatePosition);
      window.visualViewport?.removeEventListener("scroll", updatePosition);
    };
  }, [open]);

  function toggleMenu() {
    if (open) {
      setOpen(false);
      return;
    }
    const next = computeMenuCoords();
    if (next) {
      setCoords(next);
      setOpen(true);
    }
  }

  function runAndClose(action: () => void) {
    setOpen(false);
    action();
  }

  const menuContent =
    open && coords && typeof document !== "undefined"
      ? createPortal(
          <div
            ref={portalMenuRef}
            role="menu"
            aria-label="Export project documents"
            style={{
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              width: `${coords.width}px`,
              maxHeight: `${coords.maxHeight}px`,
            }}
            className="fixed z-[70] overflow-y-auto rounded-2xl border border-[#415A77]/50 bg-[#1B263B]/98 p-1.5 shadow-2xl shadow-black/85 backdrop-blur-xl"
          >
            <button
              type="button"
              role="menuitem"
              disabled={isExporting}
              onClick={() => runAndClose(onDownloadPdf)}
              className="flex w-full cursor-pointer items-start gap-2.5 rounded-xl px-3 py-2 text-left transition-colors hover:bg-[#23324D] disabled:opacity-50"
            >
              <FileDown
                className="mt-0.5 h-4 w-4 shrink-0 text-[#D4C4A8]"
                aria-hidden="true"
              />
              <span className="min-w-0">
                <span className="block text-xs font-semibold text-[#F4F1DE]">
                  Download PDF (.pdf)
                </span>
                <span className="block text-[11px] text-[#8FA2B6]">
                  Client-ready formatted A4 Project Brief
                </span>
              </span>
            </button>

            <button
              type="button"
              role="menuitem"
              disabled={isExporting}
              onClick={() => runAndClose(onDownloadMarkdown)}
              className="flex w-full cursor-pointer items-start gap-2.5 rounded-xl px-3 py-2 text-left transition-colors hover:bg-[#23324D] disabled:opacity-50"
            >
              <FileCode2
                className="mt-0.5 h-4 w-4 shrink-0 text-[#89A4C2]"
                aria-hidden="true"
              />
              <span className="min-w-0">
                <span className="block text-xs font-semibold text-[#F4F1DE]">
                  Download Markdown (.md)
                </span>
                <span className="block text-[11px] text-[#8FA2B6]">
                  GitHub, Notion &amp; docs-ready UTF-8 brief
                </span>
              </span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => runAndClose(onCopyMarkdown)}
              className="flex w-full cursor-pointer items-start gap-2.5 rounded-xl px-3 py-2 text-left transition-colors hover:bg-[#23324D]"
            >
              <Copy
                className="mt-0.5 h-4 w-4 shrink-0 text-[#9DB3A0]"
                aria-hidden="true"
              />
              <span className="min-w-0">
                <span className="block text-xs font-semibold text-[#F4F1DE]">
                  {copiedMarkdown ? "Copied Markdown" : "Copy Markdown"}
                </span>
                <span className="block text-[11px] text-[#8FA2B6]">
                  Copy formatted Markdown brief to clipboard
                </span>
              </span>
            </button>

            <button
              type="button"
              role="menuitem"
              disabled={isExporting}
              onClick={() => runAndClose(onDownloadExcel)}
              className="flex w-full cursor-pointer items-start gap-2.5 rounded-xl px-3 py-2 text-left transition-colors hover:bg-[#23324D] disabled:opacity-50"
            >
              <FileSpreadsheet
                className="mt-0.5 h-4 w-4 shrink-0 text-[#D4C4A8]"
                aria-hidden="true"
              />
              <span className="min-w-0">
                <span className="block text-xs font-semibold text-[#F4F1DE]">
                  Download Excel (.xlsx)
                </span>
                <span className="block text-[11px] text-[#8FA2B6]">
                  Editable 5-sheet client Q&amp;A workbook
                </span>
              </span>
            </button>

            <div className="my-1 border-t border-[#415A77]/36" />

            <button
              type="button"
              role="menuitem"
              onClick={() => runAndClose(onOpenPreview)}
              className="flex w-full cursor-pointer items-start gap-2.5 rounded-xl px-3 py-2 text-left transition-colors hover:bg-[#23324D]"
            >
              <Eye
                className="mt-0.5 h-4 w-4 shrink-0 text-[#C4CAD4]"
                aria-hidden="true"
              />
              <span className="min-w-0">
                <span className="block text-xs font-semibold text-[#F4F1DE]">
                  Preview Document
                </span>
                <span className="block text-[11px] text-[#8FA2B6]">
                  Inspect formatted brief &amp; Markdown source
                </span>
              </span>
            </button>
          </div>,
          document.body
        )
      : null;

  return (
    <div ref={triggerWrapRef} className="relative inline-block scroll-mt-24">
      <Button
        type="button"
        variant="secondary"
        size="compact"
        aria-haspopup="menu"
        aria-expanded={open}
        data-testid="workspace-export-menu-button"
        onClick={toggleMenu}
        isLoading={isExporting}
        loadingText={
          activeExportKind === "pdf"
            ? "Generating PDF..."
            : activeExportKind === "markdown"
              ? "Exporting MD..."
              : "Exporting..."
        }
        className="rounded-full"
      >
        <Download className="h-3.5 w-3.5 text-[#D4C4A8]" aria-hidden="true" />
        <span>Export</span>
        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 text-[#C4CAD4] transition-transform duration-150",
            open && "rotate-180"
          )}
          aria-hidden="true"
        />
      </Button>
      {menuContent}
    </div>
  );
}
