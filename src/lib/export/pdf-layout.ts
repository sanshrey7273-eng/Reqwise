import "server-only";

import {
  insertSoftTokenBreaks,
  normalizeTextForPdf,
  splitTextIntoScriptRuns,
  type PdfFontWeight,
  type PdfScriptRun,
} from "@/lib/export/pdf-fonts";
import { getTonePalette, PDF_COLORS, PDF_PAGE, type PdfStatusTone } from "@/lib/export/pdf-theme";

export interface WrappedLine {
  runs: PdfScriptRun[];
  width: number;
  hasDevanagari: boolean;
}

export interface TableColumnDef<T> {
  key: string;
  header: string;
  width: number;
  align?: "left" | "center" | "right";
  weight?: PdfFontWeight;
  getText?: (row: T, index: number) => string;
  getBadge?: (row: T, index: number) => {
    label: string;
    tone: PdfStatusTone;
  } | null;
}

const DEVANAGARI_RE = /[\u0900-\u097F\uA8E0-\uA8FF]/;

export class PdfLayoutEngine {
  public readonly doc: PDFKit.PDFDocument;
  public y: number;

  constructor(doc: PDFKit.PDFDocument) {
    this.doc = doc;
    this.y = PDF_PAGE.marginTop;
  }

  public get remainingHeight(): number {
    return PDF_PAGE.contentBottom - this.y;
  }

  public get maxPageBodyHeight(): number {
    return PDF_PAGE.contentBottom - PDF_PAGE.marginTop;
  }

  public addPage(): void {
    this.doc.addPage({ size: "A4", margin: 0 });
    this.y = PDF_PAGE.marginTop;
  }

  public ensureSpace(neededHeight: number): void {
    if (this.y + neededHeight > PDF_PAGE.contentBottom) {
      this.addPage();
    }
  }

  public measureLineHeight(
    fontSize: number,
    lineGap = 2.5,
    hasDevanagari = false
  ): number {
    this.doc.font("NotoRegular").fontSize(fontSize);
    const base = this.doc.currentLineHeight(true);
    return base + lineGap + (hasDevanagari ? 2.5 : 0);
  }

  public wrapTextToLines(
    rawText: string,
    maxWidth: number,
    fontSize: number,
    weight: PdfFontWeight = "regular"
  ): WrappedLine[] {
    const clean = normalizeTextForPdf(rawText);
    if (!clean) {
      return [];
    }

    const paragraphs = clean.split("\n");
    const lines: WrappedLine[] = [];

    for (let pIdx = 0; pIdx < paragraphs.length; pIdx += 1) {
      const para = paragraphs[pIdx].trim();
      if (!para) {
        lines.push({ runs: [], width: 0, hasDevanagari: false });
        continue;
      }

      const rawWords = para.split(/\s+/);
      const tokens: Array<{ text: string; attachToPrev: boolean }> = [];
      for (const w of rawWords) {
        if (w.length > 28) {
          const soft = insertSoftTokenBreaks(w, 28);
          const parts = soft.split("\u200B").filter((seg) => seg.length > 0);
          parts.forEach((seg, idx) => {
            tokens.push({ text: seg, attachToPrev: idx > 0 });
          });
        } else {
          tokens.push({ text: w, attachToPrev: false });
        }
      }
      let currentLineText = "";
      let currentWidth = 0;

      const spaceFont =
        weight === "bold"
          ? "NotoBold"
          : weight === "semibold"
            ? "NotoSemiBold"
            : weight === "italic"
              ? "NotoItalic"
              : "NotoRegular";
      this.doc.font(spaceFont).fontSize(fontSize);
      const spaceWidth = this.doc.widthOfString(" ");
      const wrapWidth = Math.max(12, maxWidth - 2);

      for (const tok of tokens) {
        const word = tok.text;
        const wWidth = this.measureWordWidth(word, fontSize, weight);

        // If a single word alone exceeds wrapWidth, character-split it cleanly
        if (wWidth > wrapWidth) {
          if (currentLineText.length > 0) {
            lines.push(this.buildWrappedLine(currentLineText, fontSize, weight));
            currentLineText = "";
            currentWidth = 0;
          }
          const chunks = this.splitOversizedWord(word, wrapWidth, fontSize, weight);
          for (let cIdx = 0; cIdx < chunks.length; cIdx += 1) {
            if (cIdx < chunks.length - 1) {
              lines.push(this.buildWrappedLine(chunks[cIdx], fontSize, weight));
            } else {
              currentLineText = chunks[cIdx];
              currentWidth = this.measureWordWidth(chunks[cIdx], fontSize, weight);
            }
          }
          continue;
        }

        const sep = currentLineText.length === 0 || tok.attachToPrev ? "" : " ";
        const sepWidth = sep === " " ? spaceWidth : 0;
        const projectedWidth =
          currentLineText.length === 0 ? wWidth : currentWidth + sepWidth + wWidth;

        if (projectedWidth <= wrapWidth || currentLineText.length === 0) {
          currentLineText += sep + word;
          currentWidth = projectedWidth;
        } else {
          lines.push(this.buildWrappedLine(currentLineText, fontSize, weight));
          currentLineText = word;
          currentWidth = wWidth;
        }
      }

      if (currentLineText.length > 0) {
        lines.push(this.buildWrappedLine(currentLineText, fontSize, weight));
      }
    }

    return lines;
  }

  private measureWordWidth(
    text: string,
    fontSize: number,
    weight: PdfFontWeight
  ): number {
    const runs = splitTextIntoScriptRuns(text, weight);
    let total = 0;
    for (const run of runs) {
      this.doc.font(run.font).fontSize(fontSize);
      total += this.doc.widthOfString(run.text);
    }
    return total;
  }

  private splitOversizedWord(
    word: string,
    maxWidth: number,
    fontSize: number,
    weight: PdfFontWeight
  ): string[] {
    const chars = Array.from(word);
    const pieces: string[] = [];
    let current = "";
    for (const ch of chars) {
      const candidate = current + ch;
      if (this.measureWordWidth(candidate, fontSize, weight) <= maxWidth || current.length === 0) {
        current = candidate;
      } else {
        pieces.push(current);
        current = ch;
      }
    }
    if (current.length > 0) pieces.push(current);
    return pieces;
  }

  private buildWrappedLine(
    lineText: string,
    fontSize: number,
    weight: PdfFontWeight
  ): WrappedLine {
    const runs = splitTextIntoScriptRuns(lineText, weight);
    let width = 0;
    for (const run of runs) {
      this.doc.font(run.font).fontSize(fontSize);
      width += this.doc.widthOfString(run.text);
    }
    return {
      runs,
      width,
      hasDevanagari: DEVANAGARI_RE.test(lineText),
    };
  }

  public measureLinesTotalHeight(
    lines: WrappedLine[],
    fontSize: number,
    lineGap = 2.5
  ): number {
    if (lines.length === 0) return this.measureLineHeight(fontSize, lineGap, false);
    let total = 0;
    for (const line of lines) {
      total += this.measureLineHeight(fontSize, lineGap, line.hasDevanagari);
    }
    return total;
  }

  public drawSingleLineRuns(
    line: WrappedLine,
    x: number,
    y: number,
    fontSize: number,
    color: string,
    options?: {
      maxWidth?: number;
      align?: "left" | "center" | "right";
    }
  ): void {
    let cursorX = x;
    if (options?.maxWidth && options.align === "center") {
      cursorX = x + Math.max(0, (options.maxWidth - line.width) / 2);
    } else if (options?.maxWidth && options.align === "right") {
      cursorX = x + Math.max(0, options.maxWidth - line.width);
    }

    this.doc.fillColor(color);
    for (const run of line.runs) {
      this.doc.font(run.font).fontSize(fontSize);
      this.doc.text(run.text, cursorX, y, { lineBreak: false });
      cursorX += this.doc.widthOfString(run.text);
    }
  }

  public drawWrappedParagraph(
    rawText: string,
    x: number,
    maxWidth: number,
    fontSize: number,
    color: string,
    options?: {
      weight?: PdfFontWeight;
      lineGap?: number;
      align?: "left" | "center" | "right";
      advanceY?: boolean;
      allowPageBreaks?: boolean;
    }
  ): number {
    const weight = options?.weight ?? "regular";
    const lineGap = options?.lineGap ?? 2.5;
    const lines = this.wrapTextToLines(rawText, maxWidth, fontSize, weight);
    let currentY = this.y;

    for (const line of lines) {
      const lh = this.measureLineHeight(fontSize, lineGap, line.hasDevanagari);
      if (options?.allowPageBreaks && currentY + lh > PDF_PAGE.contentBottom) {
        this.addPage();
        currentY = this.y;
      }
      this.drawSingleLineRuns(line, x, currentY, fontSize, color, {
        maxWidth,
        align: options?.align,
      });
      currentY += lh;
    }

    const drawnHeight = currentY - this.y;
    if (options?.advanceY !== false) {
      this.y = currentY;
    }
    return drawnHeight;
  }

  public drawSectionHeader(
    numberLabel: string,
    title: string,
    subtitle?: string
  ): void {
    const subtitleLines = subtitle
      ? this.wrapTextToLines(subtitle, PDF_PAGE.contentWidth, 9, "regular")
      : [];
    const subtitleHeight = subtitle
      ? this.measureLinesTotalHeight(subtitleLines, 8.6, 1.5) + 2
      : 0;
    const headerHeight = 24 + subtitleHeight;

    // Keep heading together with at least 76pt of following content to avoid bottom stranding
    this.ensureSpace(headerHeight + 76);

    const x = PDF_PAGE.marginLeft;
    const y = this.y;

    this.doc
      .save()
      .roundedRect(x, y + 1, 24, 16, 4)
      .fill(PDF_COLORS.brandDark)
      .restore();

    const numLine = this.buildWrappedLine(numberLabel, 8.8, "bold");
    this.drawSingleLineRuns(numLine, x, y + 4, 8.8, PDF_COLORS.white, {
      maxWidth: 24,
      align: "center",
    });

    const titleLine = this.buildWrappedLine(title, 12.5, "bold");
    this.drawSingleLineRuns(titleLine, x + 31, y + 1, 12.5, PDF_COLORS.brandDark);

    this.doc
      .save()
      .moveTo(x, y + 20)
      .lineTo(x + PDF_PAGE.contentWidth, y + 20)
      .lineWidth(0.8)
      .strokeColor(PDF_COLORS.borderMedium)
      .stroke()
      .restore();

    this.y = y + 24;

    if (subtitleLines.length > 0) {
      for (const line of subtitleLines) {
        const lh = this.measureLineHeight(8.6, 1.5, line.hasDevanagari);
        this.drawSingleLineRuns(line, x, this.y, 8.6, PDF_COLORS.textMuted);
        this.y += lh;
      }
      this.y += 2;
    }
  }

  public drawBadge(
    label: string,
    x: number,
    y: number,
    tone: PdfStatusTone,
    options?: { fontSize?: number; maxWidth?: number }
  ): { width: number; height: number } {
    const fontSize = options?.fontSize ?? 7.5;
    const palette = getTonePalette(tone);
    const lines = this.wrapTextToLines(
      label,
      (options?.maxWidth ?? 130) - 10,
      fontSize,
      "semibold"
    );
    const textWidth = Math.max(...lines.map((l) => l.width), 20);
    const boxWidth = Math.min(options?.maxWidth ?? 140, Math.ceil(textWidth + 12));
    const lineHeight = this.measureLineHeight(fontSize, 1, lines.some((l) => l.hasDevanagari));
    const boxHeight = Math.max(15, Math.ceil(lines.length * lineHeight + 4));

    this.doc
      .save()
      .roundedRect(x, y, boxWidth, boxHeight, 3.5)
      .fillAndStroke(palette.bg, palette.border)
      .restore();

    let textY = y + 2.5;
    for (const line of lines) {
      this.drawSingleLineRuns(line, x + 6, textY, fontSize, palette.text);
      textY += lineHeight;
    }

    return { width: boxWidth, height: boxHeight };
  }

  public drawCalloutBox(
    title: string,
    items: string[],
    tone: PdfStatusTone,
    options?: { compact?: boolean }
  ): void {
    const x = PDF_PAGE.marginLeft;
    const width = PDF_PAGE.contentWidth;
    const compact = Boolean(options?.compact);
    const padX = 12;
    const padY = compact ? 5.5 : 7.5;
    const titleFont = compact ? 9.2 : 10;
    const itemFont = compact ? 8.1 : 9;
    const lineGap = compact ? 1.2 : 2;
    const innerWidth = width - padX * 2;
    const palette = getTonePalette(tone);

    const titleLines = this.wrapTextToLines(title, innerWidth, titleFont, "bold");
    const itemLineGroups = items.map((item) =>
      this.wrapTextToLines(`• ${item}`, innerWidth, itemFont, "regular")
    );

    const titleHeight = this.measureLinesTotalHeight(titleLines, titleFont, lineGap);
    const itemsHeight = itemLineGroups.reduce(
      (sum, grp) => sum + this.measureLinesTotalHeight(grp, itemFont, lineGap) + (compact ? 1 : 2),
      0
    );
    const totalHeight = padY * 2 + titleHeight + (compact ? 2.5 : 4) + itemsHeight;

    if (totalHeight <= this.maxPageBodyHeight * 0.85) {
      this.ensureSpace(totalHeight + 4);
      const boxY = this.y;

      this.doc
        .save()
        .roundedRect(x, boxY, width, totalHeight, 5)
        .fillAndStroke(palette.bg, palette.border)
        .restore();

      // Left accent bar
      this.doc
        .save()
        .rect(x, boxY, 3.5, totalHeight)
        .fill(palette.text)
        .restore();

      let curY = boxY + padY;
      for (const line of titleLines) {
        this.drawSingleLineRuns(line, x + padX, curY, titleFont, palette.text);
        curY += this.measureLineHeight(titleFont, lineGap, line.hasDevanagari);
      }
      curY += compact ? 2 : 3;

      for (const grp of itemLineGroups) {
        for (const line of grp) {
          this.drawSingleLineRuns(line, x + padX, curY, itemFont, PDF_COLORS.textBody);
          curY += this.measureLineHeight(itemFont, lineGap, line.hasDevanagari);
        }
        curY += compact ? 1 : 2;
      }

      this.y = boxY + totalHeight + (compact ? 4 : 6);
      return;
    }

    // Fallback when list is huge: draw heading + items across pages cleanly
    this.ensureSpace(36);
    this.drawWrappedParagraph(title, x, width, 10, palette.text, {
      weight: "bold",
      allowPageBreaks: true,
    });
    this.y += 3;
    for (const item of items) {
      this.drawWrappedParagraph(`• ${item}`, x + 6, width - 6, 9, PDF_COLORS.textBody, {
        allowPageBreaks: true,
      });
      this.y += 2;
    }
    this.y += 6;
  }

  public drawTable<T>(
    rows: T[],
    columns: TableColumnDef<T>[],
    options?: {
      emptyMessage?: string;
      fontSize?: number;
      headerBg?: string;
    }
  ): void {
    const x = PDF_PAGE.marginLeft;
    const totalWidth = columns.reduce((s, c) => s + c.width, 0);
    const fontSize = options?.fontSize ?? 8.8;
    const headerFontSize = 8.6;
    const headerHeight = 19;
    const cellPadX = 6.5;
    const cellPadY = 3.5;

    if (rows.length === 0) {
      const msg = options?.emptyMessage ?? "None recorded.";
      this.ensureSpace(26);
      this.doc
        .save()
        .roundedRect(x, this.y, totalWidth, 24, 4)
        .fillAndStroke(PDF_COLORS.surfaceSubtle, PDF_COLORS.borderLight)
        .restore();
      const line = this.buildWrappedLine(msg, 9, "italic");
      this.drawSingleLineRuns(line, x + 8, this.y + 6, 9, PDF_COLORS.textMuted);
      this.y += 32;
      return;
    }

    const drawHeader = () => {
      const headerY = this.y;
      this.doc
        .save()
        .rect(x, headerY, totalWidth, headerHeight)
        .fill(options?.headerBg ?? PDF_COLORS.brandPrimary)
        .restore();

      let colX = x;
      for (const col of columns) {
        const line = this.buildWrappedLine(col.header, headerFontSize, "bold");
        this.drawSingleLineRuns(
          line,
          colX + cellPadX,
          headerY + 5,
          headerFontSize,
          PDF_COLORS.white,
          { maxWidth: col.width - cellPadX * 2, align: col.align ?? "left" }
        );
        colX += col.width;
      }
      this.y = headerY + headerHeight;
    };

    // Keep table header + first row together when possible
    const firstRowCells = columns.map((col) => {
      const badge = col.getBadge?.(rows[0], 0) ?? null;
      if (badge) {
        const badgeMaxW = col.width - cellPadX * 2;
        const bLines = this.wrapTextToLines(badge.label, badgeMaxW - 10, 7.5, "semibold");
        const bLineH = this.measureLineHeight(7.5, 1, bLines.some((l) => l.hasDevanagari));
        const bH = Math.max(15, Math.ceil(bLines.length * bLineH + 4));
        return { kind: "badge" as const, height: bH + cellPadY * 2 };
      }
      const text = col.getText?.(rows[0], 0) ?? "";
      const lines = this.wrapTextToLines(text, col.width - cellPadX * 2, fontSize, col.weight ?? "regular");
      return {
        kind: "text" as const,
        height: this.measureLinesTotalHeight(lines, fontSize, 2) + cellPadY * 2,
      };
    });
    const firstRowHeight = Math.min(
      this.maxPageBodyHeight - headerHeight - 8,
      Math.max(...firstRowCells.map((c) => c.height), 22)
    );
    this.ensureSpace(headerHeight + Math.min(firstRowHeight, 90));
    drawHeader();

    for (let rIdx = 0; rIdx < rows.length; rIdx += 1) {
      const row = rows[rIdx];
      const cellLayouts = columns.map((col) => {
        const badge = col.getBadge?.(row, rIdx) ?? null;
        if (badge) {
          const badgeMaxW = col.width - cellPadX * 2;
          const bLines = this.wrapTextToLines(
            badge.label,
            badgeMaxW - 10,
            7.5,
            "semibold"
          );
          const bLineH = this.measureLineHeight(
            7.5,
            1,
            bLines.some((l) => l.hasDevanagari)
          );
          const bH = Math.max(15, Math.ceil(bLines.length * bLineH + 4));
          return {
            badge,
            lines: bLines,
            height: bH + cellPadY * 2,
          };
        }
        const text = col.getText?.(row, rIdx) ?? "—";
        const lines = this.wrapTextToLines(
          text,
          col.width - cellPadX * 2,
          fontSize,
          col.weight ?? "regular"
        );
        return {
          badge: null,
          lines,
          height:
            Math.max(
              22,
              this.measureLinesTotalHeight(lines, fontSize, 2) + cellPadY * 2
            ),
        };
      });

      const maxRowHeight = Math.max(...cellLayouts.map((c) => c.height), 22);

      // Handle giant rows cleanly instead of overflowing page bottom or looping
      if (maxRowHeight > this.maxPageBodyHeight * 0.85) {
        if (this.remainingHeight < 60) {
          this.addPage();
          drawHeader();
        }
        this.drawSplitRow(x, columns, cellLayouts, rIdx, fontSize, cellPadX, cellPadY, drawHeader);
        continue;
      }

      if (this.y + maxRowHeight > PDF_PAGE.contentBottom) {
        this.addPage();
        drawHeader();
      }

      this.drawMeasuredRow(
        x,
        totalWidth,
        columns,
        cellLayouts,
        maxRowHeight,
        rIdx,
        fontSize,
        cellPadX,
        cellPadY
      );
    }

    this.y += 5;
  }

  private drawMeasuredRow<T>(
    x: number,
    totalWidth: number,
    columns: TableColumnDef<T>[],
    cellLayouts: Array<{
      badge: { label: string; tone: PdfStatusTone } | null;
      lines: WrappedLine[];
      height: number;
    }>,
    rowHeight: number,
    rIdx: number,
    fontSize: number,
    cellPadX: number,
    cellPadY: number
  ): void {
    const rowY = this.y;
    const bg = rIdx % 2 === 1 ? PDF_COLORS.surfaceSubtle : PDF_COLORS.white;

    this.doc
      .save()
      .rect(x, rowY, totalWidth, rowHeight)
      .fillAndStroke(bg, PDF_COLORS.borderLight)
      .restore();

    let colX = x;
    for (let cIdx = 0; cIdx < columns.length; cIdx += 1) {
      const col = columns[cIdx];
      const layout = cellLayouts[cIdx];

      if (cIdx > 0) {
        this.doc
          .save()
          .moveTo(colX, rowY)
          .lineTo(colX, rowY + rowHeight)
          .lineWidth(0.5)
          .strokeColor(PDF_COLORS.borderLight)
          .stroke()
          .restore();
      }

      if (layout.badge) {
        this.drawBadge(layout.badge.label, colX + cellPadX, rowY + cellPadY, layout.badge.tone, {
          fontSize: 7.5,
          maxWidth: col.width - cellPadX * 2,
        });
      } else {
        let lineY = rowY + cellPadY;
        for (const line of layout.lines) {
          this.drawSingleLineRuns(
            line,
            colX + cellPadX,
            lineY,
            fontSize,
            PDF_COLORS.textBody,
            {
              maxWidth: col.width - cellPadX * 2,
              align: col.align ?? "left",
            }
          );
          lineY += this.measureLineHeight(fontSize, 2, line.hasDevanagari);
        }
      }

      colX += col.width;
    }

    this.y = rowY + rowHeight;
  }

  private drawSplitRow<T>(
    x: number,
    columns: TableColumnDef<T>[],
    cellLayouts: Array<{
      badge: { label: string; tone: PdfStatusTone } | null;
      lines: WrappedLine[];
      height: number;
    }>,
    rIdx: number,
    fontSize: number,
    cellPadX: number,
    cellPadY: number,
    drawHeader: () => void
  ): void {
    const totalWidth = columns.reduce((s, c) => s + c.width, 0);
    const maxLines = Math.max(...cellLayouts.map((c) => (c.badge ? 1 : c.lines.length)), 1);
    let lineOffset = 0;

    while (lineOffset < maxLines) {
      const availLinesHeight = Math.max(24, this.remainingHeight - cellPadY * 2);
      const stepHeight = this.measureLineHeight(fontSize, 2, true);
      const fitCount = Math.max(1, Math.floor(availLinesHeight / stepHeight));
      const sliceEnd = Math.min(maxLines, lineOffset + fitCount);

      const sliceLayouts = cellLayouts.map((cell) => {
        if (cell.badge && lineOffset === 0) {
          return cell;
        }
        if (cell.badge) {
          return { badge: null, lines: [], height: 22 };
        }
        const sliced = cell.lines.slice(lineOffset, sliceEnd);
        return {
          badge: null,
          lines: sliced,
          height:
            Math.max(22, this.measureLinesTotalHeight(sliced, fontSize, 2) + cellPadY * 2),
        };
      });

      const sliceHeight = Math.max(...sliceLayouts.map((c) => c.height), 22);
      this.drawMeasuredRow(
        x,
        totalWidth,
        columns,
        sliceLayouts,
        sliceHeight,
        rIdx,
        fontSize,
        cellPadX,
        cellPadY
      );

      lineOffset = sliceEnd;
      if (lineOffset < maxLines) {
        this.addPage();
        drawHeader();
      }
    }
  }

  public applyRunningHeadersAndFooters(
    shortTitle: string,
    exportDateDisplay: string
  ): void {
    const range = this.doc.bufferedPageRange();
    const totalPages = range.count;

    for (let i = 0; i < totalPages; i += 1) {
      const pageIndex = range.start + i;
      const pageNumber = i + 1;
      this.doc.switchToPage(pageIndex);

      const leftX = PDF_PAGE.marginLeft;
      const rightEdge = PDF_PAGE.width - PDF_PAGE.marginRight;

      // Running top header from page 2 onwards
      if (pageNumber > 1) {
        const leftHdr = this.buildWrappedLine(
          "REQWISE · PROJECT BRIEF",
          7.8,
          "semibold"
        );
        this.drawSingleLineRuns(leftHdr, leftX, 24, 7.8, PDF_COLORS.brandDark);

        const rightHdr = this.buildWrappedLine(shortTitle, 7.8, "regular");
        this.drawSingleLineRuns(
          rightHdr,
          leftX,
          24,
          7.8,
          PDF_COLORS.textMuted,
          { maxWidth: PDF_PAGE.contentWidth, align: "right" }
        );

        this.doc
          .save()
          .moveTo(leftX, 39)
          .lineTo(rightEdge, 39)
          .lineWidth(0.6)
          .strokeColor(PDF_COLORS.borderLight)
          .stroke()
          .restore();
      }

      // Consistent footer on all pages (page 1..N)
      const footerLineY = PDF_PAGE.height - 40;
      const footerTextY = PDF_PAGE.height - 32;

      this.doc
        .save()
        .moveTo(leftX, footerLineY)
        .lineTo(rightEdge, footerLineY)
        .lineWidth(0.6)
        .strokeColor(PDF_COLORS.borderLight)
        .stroke()
        .restore();

      const footerLeft = this.buildWrappedLine(
        `Generated with Reqwise · ${exportDateDisplay} · AI analysis requires team & client review`,
        7.5,
        "regular"
      );
      this.drawSingleLineRuns(
        footerLeft,
        leftX,
        footerTextY,
        7.5,
        PDF_COLORS.textLight
      );

      const footerRight = this.buildWrappedLine(
        `Page ${pageNumber} of ${totalPages}`,
        7.8,
        "semibold"
      );
      this.drawSingleLineRuns(
        footerRight,
        leftX,
        footerTextY,
        7.8,
        PDF_COLORS.textMuted,
        { maxWidth: PDF_PAGE.contentWidth, align: "right" }
      );
    }
  }
}
