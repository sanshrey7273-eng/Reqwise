import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import { buildExportDocument } from "@/lib/export/build-export-document";
import { generateProjectPdfBuffer } from "@/lib/export/pdf-exporter";
import type { Requirement } from "@/types/analysis";
import type { ExportSourceSnapshot } from "@/types/export-document";

async function extractPdfTextPages(buffer: Buffer): Promise<{
  numPages: number;
  pagesText: string[];
  fullText: string;
}> {
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    disableFontFace: true,
  });
  const doc = await loadingTask.promise;
  const pagesText: string[] = [];
  for (let p = 1; p <= doc.numPages; p += 1) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const text = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ");
    pagesText.push(text);
  }
  await loadingTask.destroy();
  return {
    numPages: pagesText.length,
    pagesText,
    fullText: pagesText.join("\n"),
  };
}

function makeShortSnapshot(): ExportSourceSnapshot {
  return {
    projectTitle: "Local Bakery Website",
    projectSummary: "Simple informational brochure website for an artisan bakery.",
    originalRequest: "Build a clean 5-page bakery website with menu and contact map.",
    requirements: [
      {
        id: "r1",
        title: "5-Page Informational Website",
        description: "Home, Menu, Story, Gallery, and Contact pages.",
        category: "pages",
        status: "confirmed",
        verificationStatus: "verified",
        evidenceQuote: "5-page bakery website",
        evidenceStart: 14,
        evidenceEnd: 35,
        explanation: "Explicit page count provided.",
        provenanceType: "original_request",
      },
      {
        id: "r2",
        title: "Hosting Ownership",
        description: "Who pays and manages domain and hosting.",
        category: "content_ownership",
        status: "missing",
        verificationStatus: "not_applicable",
        evidenceQuote: null,
        evidenceStart: null,
        evidenceEnd: null,
        explanation: "Clarify domain registrar access.",
        provenanceType: "original_request",
      },
    ],
    brief: {
      projectOverview: "Clean 5-page website showcasing daily bread and pastry menu.",
      objective: "Drive foot traffic and phone orders to the neighborhood bakery.",
      confirmedScope: ["Home", "Menu", "Story", "Gallery", "Contact"],
      functionalRequirements: ["Responsive navigation", "Interactive contact map"],
      designRequirements: ["Warm editorial typography"],
      constraintsAndExclusions: ["No online payment processing"],
      timeline: "3 weeks",
      responsibilities: "Client provides photography; team builds responsive frontend.",
      contentOwnership: "Client owns domain and copy.",
      acceptanceCriteria: "All 5 pages pass mobile responsiveness checks.",
      openDecisions: ["Confirm domain registrar account."],
    },
    editedBriefFields: [],
    deliverables: [
      {
        id: "d1",
        requirementId: "r1",
        title: "5-Page Static Web Build",
        isCompleted: true,
        source: "ai",
      },
    ],
    questions: [
      {
        id: "q1",
        requirementId: "r2",
        question: "Do you already own the bakery domain?",
        reason: "Needed for DNS setup.",
        priority: "HIGH",
        source: "ai",
      },
    ],
    exportedAtIso: "2026-12-17T08:00:00.000Z",
  };
}

function makeLargeSnapshot(): ExportSourceSnapshot {
  const reqs: Requirement[] = [];
  for (let i = 1; i <= 26; i += 1) {
    reqs.push({
      id: `req-large-${i}`,
      title: `Requirement Item #${i}: Automated Workflow Module`,
      description:
        i === 5
          ? `Very detailed technical specification: ${"End-to-end encrypted audit trail with configurable role permissions and automated scheduled exports. ".repeat(14)}`
          : `Standard clear specification for functional capability module #${i} supporting audit logs and responsive views.`,
      category: i % 3 === 0 ? "features" : i % 3 === 1 ? "pages" : "constraints",
      status: i <= 18 ? "confirmed" : i <= 22 ? "unclear" : "missing",
      verificationStatus: i <= 18 ? "verified" : i <= 22 ? "flagged" : "not_applicable",
      evidenceQuote: i <= 22 ? "module" : null,
      evidenceStart: i <= 22 ? 0 : null,
      evidenceEnd: i <= 22 ? 6 : null,
      explanation: `Rationale note for capability #${i}.`,
      provenanceType: "original_request",
    });
  }

  return {
    ...makeShortSnapshot(),
    projectTitle: "Enterprise Multi-Tenant Operations Portal (26 Modules)",
    requirements: reqs,
    deliverables: Array.from({ length: 16 }, (_, idx) => ({
      id: `del-large-${idx + 1}`,
      requirementId: `req-large-${idx + 1}`,
      title: `Deliverable Milestone #${idx + 1} — Deployment Package`,
      isCompleted: idx < 6,
      source: "ai" as const,
    })),
  };
}

function makeMultilingualConflictSnapshot(): ExportSourceSnapshot {
  return {
    ...makeShortSnapshot(),
    projectTitle: "Café & Chai Store — हिंदी सहायता ₹4,50,000",
    originalRequest:
      "Build Café & Chai portal with budget ₹4,50,000 and हिंदी सहायता पेज plus https://cdn.example.com/assets/very/long/catalog/export/spec/sheet?version=20261217&format=detailed_pdf",
    requirements: [
      {
        id: "r-multi-1",
        title: "Indian Rupee & Multilingual Support (हिंदी)",
        description:
          "Display pricing as ₹4,50,000 with Hindi customer portal (ग्राहक सहायता केंद्र) and reference URL https://cdn.example.com/assets/very/long/catalog/export/spec/sheet?version=20261217",
        category: "features",
        status: "confirmed",
        verificationStatus: "verified",
        evidenceQuote: "₹4,50,000",
        evidenceStart: 39,
        evidenceEnd: 48,
        explanation: "Explicit Indian currency and Devanagari copy 🚀.",
        provenanceType: "clarification_answer",
      },
    ],
    contradictions: [
      {
        id: "c1",
        dedupeKey: "budget:range",
        affectedRequirementId: "r-multi-1",
        affectedSourceRequirementId: "r-multi-1",
        category: "budget",
        subtype: "budget",
        title: "Budget Ceiling Conflict",
        explanation: "Initial message stated ₹4,50,000 while follow-up suggested ₹2,00,000 cap.",
        impactSummary: "Impacts payment gateway & हिंदी FAQ scope.",
        severity: "high",
        severityReason: "Materially changes scope.",
        suggestedQuestion: "Confirm approved INR budget ceiling.",
        detectionMethod: "rule",
        resolutionStatus: "open",
        resolutionAction: null,
        resolutionExplanation: null,
        resolutionValue: null,
        resolvedAt: null,
        evidence: [
          {
            role: "earlier",
            sourceType: "client_message",
            messageId: "m1",
            answerId: null,
            sourceSequence: 1,
            sourceLabel: "Original Request",
            evidenceQuote: "₹4,50,000",
            evidenceStart: 39,
            evidenceEnd: 48,
          },
          {
            role: "later",
            sourceType: "client_message",
            messageId: "m2",
            answerId: null,
            sourceSequence: 2,
            sourceLabel: "Follow-up #1",
            evidenceQuote: "₹2,00,000 maximum",
            evidenceStart: 0,
            evidenceEnd: 17,
          },
        ],
      },
    ],
    approvedClarifications: [
      {
        answerId: "a1",
        stableQuestionId: "sq1",
        targetSourceRequirementId: null,
        questionText: "Primary regional language?",
        answerText: "Hindi (हिंदी) and English bilingual interface.",
        approvedAt: "2026-12-17T06:00:00.000Z",
      },
    ],
  };
}

describe("Phase 15.2–15.4 — A4 PDF Generation Engine", () => {
  it("generates a valid multi-page A4 PDF for a short project without blank pages or missing headers", async () => {
    const doc = buildExportDocument(makeShortSnapshot());
    const buf = await generateProjectPdfBuffer(doc);

    expect(buf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    expect(buf.length).toBeGreaterThan(15_000);

    const parsed = await extractPdfTextPages(buf);
    expect(parsed.numPages).toBeGreaterThanOrEqual(2);
    expect(parsed.numPages).toBeLessThanOrEqual(6);
    expect(parsed.fullText).toContain("Local Bakery Website");
    expect(parsed.fullText).toContain("Page 1 of");
    expect(parsed.fullText).toContain(`Page ${parsed.numPages} of ${parsed.numPages}`);
    expect(parsed.pagesText.every((txt) => txt.trim().length > 40)).toBe(true);
    expect(parsed.fullText).not.toContain("undefined");
  });

  it("handles large 26-requirement projects with giant split rows and clean multi-page pagination", async () => {
    const doc = buildExportDocument(makeLargeSnapshot());
    const buf = await generateProjectPdfBuffer(doc);
    const parsed = await extractPdfTextPages(buf);

    expect(parsed.numPages).toBeGreaterThanOrEqual(4);
    expect(parsed.fullText).toContain("Requirement Item #1:");
    expect(parsed.fullText).toContain("Requirement Item #26:");
    expect(parsed.fullText).toContain("Deliverable Milestone #16");
    expect(parsed.fullText).toContain("REQWISE");
    expect(parsed.pagesText.every((txt) => txt.trim().length > 40)).toBe(true);
  });

  it("renders Devanagari scripts, Indian Rupee symbol, accented characters, conflicts, and long URLs cleanly", async () => {
    const doc = buildExportDocument(makeMultilingualConflictSnapshot());
    const buf = await generateProjectPdfBuffer(doc);
    const parsed = await extractPdfTextPages(buf);

    expect(parsed.fullText).toContain("Café & Chai Store");
    expect(parsed.fullText).toContain("₹4,50,000");
    // OpenType GSUB visual glyph stream orders short-i matra visually before consonant
    expect(parsed.fullText.includes("हिंदी") || parsed.fullText.includes("िहंदी")).toBe(true);
    expect(parsed.fullText).toContain("ग्राहक");
    expect(parsed.fullText).toContain("Budget Ceiling Conflict");
    expect(parsed.fullText).toContain("Approved Client Decisions");
    expect(parsed.fullText).not.toContain("https:/ /");
    // Astral emoji was converted cleanly rather than left raw
    expect(parsed.fullText).not.toContain("🚀");
  });
});
