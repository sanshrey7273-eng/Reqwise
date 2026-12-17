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

interface MenuCoords {
  top: number;
  left: number;
  width: number;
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
    const desiredWidth = Math.min(288, window.innerWidth - 16);
    // Align right edge with trigger on wide screens, clamp within 8px..innerWidth-8px
    let left = rect.right - desiredWidth;
    if (left < 8) {
      left = Math.max(8, Math.min(rect.left, window.innerWidth - desiredWidth - 8));
    }
    const maxTop = Math.max(8, window.innerHeight - 280);
    const top = Math.min(rect.bottom + 8, maxTop);
    return { top, left, width: desiredWidth };
  }

  useEffect(() => {
    if (!open) return undefined;

    const updatePosition = () => {
      const next = computeMenuCoords();
      if (next) setCoords(next);
    };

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
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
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
            }}
            className="fixed z-[70] rounded-2xl border border-[#415A77]/50 bg-[#1B263B]/98 p-1.5 shadow-2xl shadow-black/85 backdrop-blur-xl"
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
    <div ref={triggerWrapRef} className="relative inline-block">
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
