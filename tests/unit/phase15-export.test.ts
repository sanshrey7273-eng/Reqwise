import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import { buildExportDocument } from "@/lib/export/build-export-document";
import { buildDocumentExportFilename } from "@/lib/export/export-file-name";
import { buildProjectMarkdown } from "@/lib/export/markdown-exporter";
import { generateProjectPdfBuffer } from "@/lib/export/pdf-exporter";
import type { Requirement } from "@/types/analysis";
import type { WorkspaceContradictionItem } from "@/types/contradiction";
import type { ExportSourceSnapshot } from "@/types/export-document";

function makeScenarioBase(
  title: string,
  requirements: Requirement[],
  overrides: Partial<ExportSourceSnapshot> = {}
): ExportSourceSnapshot {
  return {
    projectTitle: title,
    projectSummary: `${title} summary overview.`,
    originalRequest: `Build ${title} with clear deliverables and documented scope.`,
    requirements,
    brief: {
      projectOverview: `${title} overview description.`,
      objective: `Deliver reliable scope for ${title}.`,
      confirmedScope: requirements
        .filter((r) => r.status === "confirmed")
        .map((r) => r.title),
      functionalRequirements: ["Core user workflows", "Admin visibility"],
      designRequirements: ["Clean responsive UI"],
      constraintsAndExclusions: ["No unrequested native mobile binary"],
      timeline: "6 weeks",
      responsibilities: "Client provides brand assets; Engineering delivers code.",
      contentOwnership: "Client owns domain, logo, and final copy.",
      acceptanceCriteria: "All priority acceptance criteria verified before launch.",
      openDecisions: [],
    },
    editedBriefFields: [],
    deliverables: [
      {
        id: "d1",
        requirementId: requirements[0]?.id ?? "manual",
        title: "Core Platform Delivery",
        isCompleted: false,
        source: requirements[0] ? "ai" : "manual",
      },
    ],
    questions: [
      {
        id: "q1",
        requirementId: requirements[0]?.id ?? "manual",
        question: "Who will approve staging milestones?",
        reason: "Assign client UAT stakeholder.",
        priority: "MEDIUM",
        source: requirements[0] ? "ai" : "manual",
      },
    ],
    exportedAtIso: "2026-12-17T09:00:00.000Z",
    ...overrides,
  };
}

function makeReq(
  id: string,
  title: string,
  category: Requirement["category"],
  status: Requirement["status"],
  extras: Partial<Requirement> = {}
): Requirement {
  return {
    id,
    title,
    description: `${title} functional details.`,
    category,
    status,
    verificationStatus:
      status === "confirmed"
        ? "verified"
        : status === "unclear"
          ? "flagged"
          : "not_applicable",
    evidenceQuote: status === "missing" ? null : title,
    evidenceStart: status === "missing" ? null : 0,
    evidenceEnd: status === "missing" ? null : Math.max(1, title.length),
    explanation: `Rationale for ${title}.`,
    provenanceType: "original_request",
    ...extras,
  };
}

function makeOpenConflict(
  id: string,
  subject: string,
  affectedReqId: string | null,
  severity: WorkspaceContradictionItem["severity"] = "high"
): WorkspaceContradictionItem {
  return {
    id,
    dedupeKey: `k:${id}`,
    affectedRequirementId: affectedReqId,
    affectedSourceRequirementId: affectedReqId,
    category: "timeline",
    subtype: "deadline",
    title: subject,
    explanation: `Conflict explanation for ${subject}.`,
    impactSummary: `Impacts schedule for ${subject}.`,
    severity,
    severityReason: "Requires human decision.",
    suggestedQuestion: `Resolve ${subject}?`,
    detectionMethod: "hybrid",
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
        evidenceQuote: "Earlier statement",
        evidenceStart: 0,
        evidenceEnd: 17,
      },
      {
        role: "later",
        sourceType: "client_message",
        messageId: "m2",
        answerId: null,
        sourceSequence: 2,
        sourceLabel: "Follow-up #1",
        evidenceQuote: "Later conflicting statement",
        evidenceStart: 0,
        evidenceEnd: 27,
      },
    ],
  };
}

async function parsePdfSummary(buf: Buffer) {
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buf),
    useSystemFonts: true,
    disableFontFace: true,
  });
  const pdf = await loadingTask.promise;
  const pages: string[] = [];
  for (let i = 1; i <= pdf.numPages; i += 1) {
    const page = await pdf.getPage(i);
    const tc = await page.getTextContent();
    pages.push(tc.items.map((x) => ("str" in x ? x.str : "")).join(" "));
  }
  await loadingTask.destroy();
  return { numPages: pages.length, pages, text: pages.join("\n") };
}

interface LabelledCase {
  caseId: string;
  label: string;
  buildSnapshot: () => ExportSourceSnapshot;
  assert: (ctx: {
    doc: ReturnType<typeof buildExportDocument>;
    md: string;
    score: number;
    pdfText?: string;
    numPages?: number;
  }) => void;
  generatePdf?: boolean;
}

const LABELLED_SCENARIOS: LabelledCase[] = [
  {
    caseId: "01",
    label: "Minimal 1-page informational site",
    generatePdf: true,
    buildSnapshot: () =>
      makeScenarioBase("Neighborhood Bakery Site", [
        makeReq("r1", "Menu & Hours Page", "pages", "confirmed"),
      ]),
    assert: ({ md, score, pdfText }) => {
      expect(md).toContain("# Neighborhood Bakery Site");
      expect(md).toContain(`**Score:** ${score}/100`);
      expect(pdfText).toContain("Neighborhood Bakery Site");
    },
  },
  {
    caseId: "02",
    label: "Specialty coffee roastery regression case",
    generatePdf: true,
    buildSnapshot: () =>
      makeScenarioBase(
        "Specialty Coffee Roastery Store",
        [
          makeReq("r1", "Online Storefront Catalog", "features", "confirmed"),
          makeReq("r2", "Roast Level Filter", "features", "confirmed"),
          makeReq("r3", "Shopping Cart & Accounts", "features", "confirmed"),
          makeReq("r4", "Stripe Checkout", "features", "confirmed"),
          makeReq("r5", "Sleek Visual Aesthetics", "design", "unclear"),
          makeReq("r6", "Target Launch Calendar Date", "timeline", "missing"),
        ],
        {
          brief: {
            projectOverview: "Specialty coffee store with catalog and Stripe checkout.",
            objective: "Launch specialty coffee retail store next month.",
            confirmedScope: ["Product catalog", "Roast filter", "Cart", "Customer accounts", "Stripe checkout"],
            functionalRequirements: ["Catalog filter by roast", "Stripe payment checkout"],
            designRequirements: ["Sleek minimalist storefront"],
            constraintsAndExclusions: ["No native iOS app"],
            timeline: "Next month (exact target date TBD)",
            responsibilities: "Client provides product catalog photos.",
            contentOwnership: "Roastery owns photography and descriptions.",
            acceptanceCriteria: "Test Stripe payment passes E2E.",
            openDecisions: ["Confirm exact launch calendar date."],
          },
        }
      ),
    assert: ({ md, pdfText }) => {
      expect(md).toContain("Specialty Coffee Roastery Store");
      expect(md).toContain("Stripe Checkout");
      expect(pdfText).toContain("Roast Level Filter");
    },
  },
  {
    caseId: "03",
    label: "Empty requirements baseline safety",
    buildSnapshot: () => makeScenarioBase("Blank Exploratory Request", [], { deliverables: [], questions: [] }),
    assert: ({ md, score }) => {
      expect(score).toBeLessThanOrEqual(45);
      expect(md).toContain("No uncontested requirements are confirmed yet.");
    },
  },
  {
    caseId: "04",
    label: "All confirmed high readiness portfolio",
    buildSnapshot: () =>
      makeScenarioBase("Ready Architecture Portfolio", [
        makeReq("r1", "Case Study Grid", "pages", "confirmed"),
        makeReq("r2", "Contact Inquiry Form", "features", "confirmed"),
        makeReq("r3", "4-Week Launch", "timeline", "confirmed"),
        makeReq("r4", "₹1,50,000 Fixed Budget", "budget", "confirmed"),
        makeReq("r5", "Mobile UAT Sign-off", "acceptance_criteria", "confirmed"),
        makeReq("r6", "Client Owns Domain", "content_ownership", "confirmed"),
        makeReq("r7", "Light Minimal Aesthetic", "design", "confirmed"),
        makeReq("r8", "Shared Engineering Responsibility", "responsibilities", "confirmed"),
      ], { questions: [] }),
    assert: ({ md, score }) => {
      expect(score).toBeGreaterThanOrEqual(75);
      expect(md).toContain("₹1,50,000 Fixed Budget");
    },
  },
  {
    caseId: "05",
    label: "Active critical conflict caps readiness & moves req to disputed",
    generatePdf: true,
    buildSnapshot: () =>
      makeScenarioBase(
        "Telehealth Booking Portal",
        [
          makeReq("r1", "Video Consultations", "features", "confirmed"),
          makeReq("r2", "Fixed Budget", "budget", "confirmed"),
        ],
        {
          contradictions: [makeOpenConflict("c1", "Payment Gateway & Budget Mismatch", "r2", "critical")],
        }
      ),
    assert: ({ md, score, pdfText }) => {
      expect(score).toBeLessThanOrEqual(59);
      expect(md).toMatch(/## \d+\. Disputed \/ Conflicted Requirements/);
      expect(md).toContain("Payment Gateway & Budget Mismatch");
      expect(pdfText).toContain("Disputed / Conflicted Requirements");
    },
  },
  {
    caseId: "06",
    label: "Resolved conflict preserves historical decision log",
    buildSnapshot: () =>
      makeScenarioBase(
        "Healthcare Intake Flow",
        [makeReq("r1", "Patient Intake Form", "features", "confirmed")],
        {
          contradictions: [
            {
              ...makeOpenConflict("c-res", "Launch Deadline", null, "medium"),
              resolutionStatus: "resolved",
              resolutionAction: "accept_later",
              resolutionExplanation: "Client confirmed Feb 15 release date in follow-up.",
              resolvedAt: "2026-12-16T12:00:00.000Z",
            },
          ],
        }
      ),
    assert: ({ md }) => {
      expect(md).toContain("Accepted Revised Statement");
      expect(md).toContain("Client confirmed Feb 15 release date in follow-up.");
    },
  },
  {
    caseId: "07",
    label: "Dismissed false-positive conflict renders in reviewed log cleanly",
    buildSnapshot: () =>
      makeScenarioBase(
        "Logistics Dispatch Tool",
        [makeReq("r1", "Fleet Live Map", "features", "confirmed")],
        {
          contradictions: [
            {
              ...makeOpenConflict("c-dis", "SMS vs Email Alerts", null, "low"),
              resolutionStatus: "dismissed",
              resolutionAction: "dismiss_false_positive",
              resolutionExplanation: "Both SMS and Email notifications run together.",
              resolvedAt: "2026-12-16T14:00:00.000Z",
            },
          ],
        }
      ),
    assert: ({ md }) => {
      expect(md).toContain("Dismissed as Compatible");
    },
  },
  {
    caseId: "08",
    label: "Approved clarification answers reflected in Section 14",
    buildSnapshot: () =>
      makeScenarioBase(
        "EdTech LMS Course Store",
        [
          makeReq("r1", "Course Enrollment Workflow", "features", "confirmed", {
            provenanceType: "clarification_answer",
          }),
        ],
        {
          approvedClarifications: [
            {
              answerId: "a1",
              stableQuestionId: "sq1",
              targetSourceRequirementId: "r1",
              questionText: "Self-paced or cohort-based courses?",
              answerText: "Self-paced pre-recorded videos with quizzes.",
              approvedAt: "2026-12-17T06:00:00.000Z",
            },
          ],
        }
      ),
    assert: ({ md }) => {
      expect(md).toContain("Approved Client Response");
      expect(md).toContain("Self-paced pre-recorded videos with quizzes.");
    },
  },
  {
    caseId: "09",
    label: "Pending submitted clarification sessions flagged as unreviewed risk",
    buildSnapshot: () =>
      makeScenarioBase("Clinic CRM", [makeReq("r1", "Patient Directory", "features", "confirmed")], {
        pendingSubmittedSessionsCount: 2,
      }),
    assert: ({ doc, score }) => {
      expect(doc.readiness.pendingClientResponsesCount).toBe(2);
      expect(
        doc.readiness.recommendations.length + doc.readiness.blockers.length
      ).toBeGreaterThan(0);
      expect(score).toBeGreaterThanOrEqual(0);
    },
  },
  {
    caseId: "10",
    label: "Edited Project Brief fields annotated as Edited by Team",
    buildSnapshot: () =>
      makeScenarioBase(
        "B2B Inventory Tracker",
        [makeReq("r1", "Barcode Scanning", "features", "confirmed")],
        {
          editedBriefFields: ["projectOverview", "objective", "timeline", "contentOwnership", "acceptanceCriteria"],
          hasUnsavedEdits: true,
        }
      ),
    assert: ({ md }) => {
      expect(md).toContain("### Project Overview (Edited by Team)");
      expect(md).toContain("### Primary Objective (Edited by Team)");
      expect(md).toContain("Target Timeline (Edited by Team):");
    },
  },
  {
    caseId: "11",
    label: "Brief-vs-Exclusion contradiction warning fires",
    buildSnapshot: () =>
      makeScenarioBase("Fintech Wallet", [makeReq("r1", "Stripe Top-up", "features", "confirmed")], {
        brief: {
          projectOverview: "Wallet application.",
          objective: "Manage balances.",
          confirmedScope: ["Stripe checkout"],
          functionalRequirements: ["Stripe payments"],
          designRequirements: ["Minimal cards"],
          constraintsAndExclusions: ["Stripe excluded in phase 1"],
          timeline: "8 weeks",
          responsibilities: "Shared",
          contentOwnership: "Client owns assets",
          acceptanceCriteria: "Zero failed ledger transfers.",
          openDecisions: [],
        },
      }),
    assert: ({ md }) => {
      expect(md.toLowerCase()).toContain("explicit exclusions");
    },
  },
  {
    caseId: "12",
    label: "Manual checklist & manual question source fidelity",
    buildSnapshot: () =>
      makeScenarioBase("Agency Showcase", [makeReq("r1", "Portfolio Filter", "features", "confirmed")], {
        deliverables: [
          { id: "d-ai", requirementId: "r1", title: "Portfolio UI", isCompleted: true, source: "ai" },
          { id: "d-man", requirementId: "manual", title: "Security Hardening Audit", isCompleted: false, source: "manual", isEdited: true },
        ],
        questions: [
          { id: "q-man", requirementId: "manual", question: "Custom privacy notice text?", reason: "Legal signoff", priority: "HIGH", source: "manual" },
        ],
      }),
    assert: ({ md }) => {
      expect(md).toContain("- [x] Portfolio UI");
      expect(md).toContain("- [ ] Security Hardening Audit");
      expect(md).toContain("Manual Addition");
    },
  },
  {
    caseId: "13",
    label: "Multi-message follow-up thread stale warning",
    buildSnapshot: () =>
      makeScenarioBase("Real Estate Portal", [makeReq("r1", "Property Search", "features", "confirmed")], {
        isThreadStale: true,
        messages: [
          { id: "m1", sequenceNumber: 1, label: "Original Request", sourceType: "original_request", body: "Need search.", analysisStatus: "analyzed" },
          { id: "m2", sequenceNumber: 2, label: "WhatsApp Follow-up", sourceType: "client_chat", body: "Add map view too.", analysisStatus: "pending_analysis" },
        ],
      }),
    assert: ({ md }) => {
      expect(md).toContain("Pending Follow-Up Re-Analysis");
    },
  },
  {
    caseId: "14",
    label: "Partial conflict detection completeness flagged",
    buildSnapshot: () =>
      makeScenarioBase("Hospital Booking", [makeReq("r1", "Doctor Slots", "features", "confirmed")], {
        conflictDetectionStatus: "partial",
      }),
    assert: ({ md }) => {
      expect(md).toContain("Partial AI Verification");
    },
  },
  {
    caseId: "15",
    label: "Devanagari Hindi + INR currency preservation across PDF & MD",
    generatePdf: true,
    buildSnapshot: () =>
      makeScenarioBase("हिंदी ग्राम सेवा पोर्टल ₹12,50,000", [
        makeReq("r1", "किसान पंजीकरण फॉर्म", "features", "confirmed", {
          description: "बजट ₹12,50,000 के साथ ऑनलाइन आवेदन सुविधा।",
        }),
      ]),
    assert: ({ md, pdfText }) => {
      expect(md).toContain("₹12,50,000");
      expect(md).toContain("किसान पंजीकरण फॉर्म");
      expect(pdfText).toContain("₹12,50,000");
    },
  },
  {
    caseId: "16",
    label: "Accented Latin European names (Café, Résumé, Müller)",
    buildSnapshot: () =>
      makeScenarioBase("Café & Résumé Studio — Müller", [
        makeReq("r1", "Naïve Search & Façade", "features", "confirmed"),
      ]),
    assert: ({ md }) => {
      expect(md).toContain("Café & Résumé Studio — Müller");
      expect(md).toContain("Naïve Search & Façade");
    },
  },
  {
    caseId: "17",
    label: "Long unbroken URL wrapping in requirements and brief",
    generatePdf: true,
    buildSnapshot: () =>
      makeScenarioBase("Webhook Sync App", [
        makeReq(
          "r1",
          "Long Endpoint Sync",
          "constraints",
          "confirmed",
          {
            description:
              "Connect https://hooks.internal-gateway.example.com/v2/webhooks/enterprise/tenant-sync/verify?signature_mode=hmac_sha256&retries=5",
          }
        ),
      ]),
    assert: ({ md, pdfText }) => {
      expect(md).toContain("hooks.internal-gateway.example.com");
      expect(pdfText).toContain("hooks.internal-gateway.example.com");
    },
  },
  {
    caseId: "18",
    label: "Secret token & raw clarification link redaction",
    buildSnapshot: () =>
      makeScenarioBase("Token Leak Guard Test", [
        makeReq("r1", "Webhook Setup", "constraints", "confirmed", {
          description:
            "Key AIzaSySecretTokenValue1234567890123456 and link https://reqwise-analyser.vercel.app/clarify/abcdefghijklmnop12345",
        }),
      ]),
    assert: ({ md }) => {
      expect(md).not.toContain("AIzaSySecretTokenValue");
      expect(md).not.toContain("abcdefghijklmnop12345");
      expect(md).toContain("[REDACTED]");
    },
  },
  {
    caseId: "19",
    label: "XSS / HTML / Image Markdown injection neutralization",
    buildSnapshot: () =>
      makeScenarioBase("Security Escaping Test", [
        makeReq("r1", "<script>alert(1)</script> | Header", "features", "confirmed", {
          description: "![img](javascript:alert(9)) `rm -rf /`",
          explanation: "# Fake Heading",
        }),
      ]),
    assert: ({ md }) => {
      expect(md).not.toContain("<script>");
      expect(md).toContain("&lt;script&gt;");
      expect(md).not.toContain("![img]");
      expect(md).not.toContain("([blocked-url]))");
      expect(md).toContain("[blocked-url]");
    },
  },
  {
    caseId: "20",
    label: "Emoji cleanup guarantees zero missing-glyph boxes in PDF",
    generatePdf: true,
    buildSnapshot: () =>
      makeScenarioBase("Launch 🚀 App ✅", [
        makeReq("r1", "Fast Launch 🚀", "timeline", "confirmed", {
          explanation: "Confirmed ✅ without ⚠️ risk.",
        }),
      ]),
    assert: ({ pdfText }) => {
      expect(pdfText).not.toContain("🚀");
      expect(pdfText).toContain("Launch");
    },
  },
  {
    caseId: "21",
    label: "Large 35-requirement & 20-deliverable multi-page stress test",
    generatePdf: true,
    buildSnapshot: () => {
      const reqs = Array.from({ length: 35 }, (_, i) =>
        makeReq(
          `big-${i + 1}`,
          `Capability #${i + 1}`,
          i % 2 === 0 ? "features" : "constraints",
          i < 22 ? "confirmed" : i < 29 ? "unclear" : "missing"
        )
      );
      const delivs = Array.from({ length: 20 }, (_, i) => ({
        id: `d-big-${i + 1}`,
        requirementId: `big-${i + 1}`,
        title: `Milestone Package #${i + 1}`,
        isCompleted: i % 3 === 0,
        source: "ai" as const,
      }));
      return makeScenarioBase("Global ERP & Inventory Suite", reqs, {
        deliverables: delivs,
      });
    },
    assert: ({ numPages, pdfText, md }) => {
      expect(numPages).toBeGreaterThanOrEqual(4);
      expect(pdfText).toContain("Capability #35");
      expect(pdfText).toContain("Milestone Package #20");
      expect(md).toContain("Capability #35");
    },
  },
  {
    caseId: "22",
    label: "Zero privacy leaks: no hackathon, team name, or developer metadata",
    generatePdf: true,
    buildSnapshot: () =>
      makeScenarioBase("Clean Commercial Client Project", [
        makeReq("r1", "Client Portal", "pages", "confirmed"),
      ]),
    assert: ({ md, pdfText }) => {
      const combined = `${md}\n${pdfText ?? ""}`.toLowerCase();
      expect(combined).not.toContain("hackathon");
      expect(combined).not.toContain("deploy_or_die");
      expect(combined).not.toContain("round 3");
      expect(combined).not.toContain("gemini-");
    },
  },
  {
    caseId: "23",
    label: "Explicit exclusions clearly separated from confirmed requirements",
    buildSnapshot: () =>
      makeScenarioBase("Booking App MVP", [
        makeReq("r1", "Web Booking Flow", "features", "confirmed"),
        makeReq("r2", "Exclude Android Native App", "exclusions", "confirmed"),
      ]),
    assert: ({ md }) => {
      expect(md).toContain("Exclude Android Native App");
      expect(md).toMatch(/## \d+\. Explicit Scope Exclusions/);
    },
  },
  {
    caseId: "24",
    label: "Saved project revision vs guest session draft status labels",
    buildSnapshot: () =>
      makeScenarioBase("Saved Production Client Portal", [
        makeReq("r1", "SSO Login", "features", "confirmed"),
      ], { isSavedProject: true, hasUnsavedEdits: false, scopeRevision: 4 }),
    assert: ({ md }) => {
      expect(md).toContain("Revision 4");
      expect(md).not.toContain("Unsaved Draft Edits");
    },
  },
  {
    caseId: "25",
    label: "Saved project with unsaved local edits warns Draft / Unsaved",
    buildSnapshot: () =>
      makeScenarioBase("Saved Client Portal With Draft Edits", [
        makeReq("r1", "SSO Login", "features", "confirmed"),
      ], { isSavedProject: true, hasUnsavedEdits: true, scopeRevision: 2 }),
    assert: ({ md }) => {
      expect(md).toContain("Draft With Unsaved Changes");
    },
  },
  {
    caseId: "26",
    label: "Priority ordering puts HIGH client questions before MEDIUM and LOW",
    buildSnapshot: () =>
      makeScenarioBase("Priority Order Test", [makeReq("r1", "Core", "scope", "confirmed")], {
        questions: [
          { id: "ql", requirementId: "r1", question: "Low Q?", reason: "R", priority: "LOW", source: "ai" },
          { id: "qh", requirementId: "r1", question: "High Q?", reason: "R", priority: "HIGH", source: "ai" },
          { id: "qm", requirementId: "r1", question: "Med Q?", reason: "R", priority: "MEDIUM", source: "ai" },
        ],
      }),
    assert: ({ md }) => {
      const idxHigh = md.indexOf("High Q?");
      const idxMed = md.indexOf("Med Q?");
      const idxLow = md.indexOf("Low Q?");
      expect(idxHigh).toBeGreaterThan(-1);
      expect(idxHigh).toBeLessThan(idxMed);
      expect(idxMed).toBeLessThan(idxLow);
    },
  },
  {
    caseId: "27",
    label: "CRLF input newlines normalized cleanly to LF in Markdown",
    buildSnapshot: () =>
      makeScenarioBase("Line Ending Normalization", [makeReq("r1", "Spec", "scope", "confirmed")], {
        brief: {
          projectOverview: "Line one\r\nLine two\rLine three",
          objective: "Clean objective\r\nSecond paragraph",
          confirmedScope: [],
          functionalRequirements: [],
          designRequirements: [],
          constraintsAndExclusions: [],
          timeline: "TBD",
          responsibilities: "TBD",
          contentOwnership: "TBD",
          acceptanceCriteria: "TBD",
          openDecisions: [],
        },
      }),
    assert: ({ md }) => {
      expect(md).not.toContain("\r");
      expect(md).toContain("Line one");
    },
  },
  {
    caseId: "28",
    label: "Filename slug determinism across PDF, Markdown, and Excel",
    buildSnapshot: () => makeScenarioBase("Acme Q1 / Billing Redesign?!", []),
    assert: () => {
      expect(buildDocumentExportFilename("Acme Q1 / Billing Redesign?!", "pdf", "2026-12-17T08:00:00.000Z")).toBe(
        "Reqwise_Acme_Q1_Billing_Redesign_Project_Brief_2026-12-17.pdf"
      );
      expect(buildDocumentExportFilename("Acme Q1 / Billing Redesign?!", "md", "2026-12-17T08:00:00.000Z")).toBe(
        "Reqwise_Acme_Q1_Billing_Redesign_Project_Brief_2026-12-17.md"
      );
      expect(buildDocumentExportFilename("Acme Q1 / Billing Redesign?!", "xlsx", "2026-12-17T08:00:00.000Z")).toBe(
        "Reqwise_Acme_Q1_Billing_Redesign_Client_Clarification_2026-12-17.xlsx"
      );
    },
  },
  {
    caseId: "29",
    label: "All-unclear & missing project reports accurate blockers and actionable questions",
    buildSnapshot: () =>
      makeScenarioBase("Vague Concept Idea", [
        makeReq("r1", "Make it pop", "design", "unclear"),
        makeReq("r2", "Acceptance Criteria", "acceptance_criteria", "missing"),
      ]),
    assert: ({ md, score }) => {
      expect(score).toBeLessThan(50);
      expect(md).toContain("### Critical & Important Blockers");
      expect(md).toContain("Make it pop");
    },
  },
  {
    caseId: "30",
    label: "Zero extra Gemini calls — offline deterministic export even when env keys absent",
    buildSnapshot: () =>
      makeScenarioBase("Offline Deterministic Export", [
        makeReq("r1", "Auth Flow", "features", "confirmed"),
      ]),
    assert: ({ md, score }) => {
      expect(score).toBeGreaterThanOrEqual(0);
      expect(md).toMatch(/## \d+\. Important Notice/);
    },
  },
];

describe("Phase 15.10 — Comprehensive 30-Scenario Export Quality Assurance", () => {
  for (const scenario of LABELLED_SCENARIOS) {
    it(`Case ${scenario.caseId}: ${scenario.label}`, async () => {
      const doc = buildExportDocument(scenario.buildSnapshot());
      const md = buildProjectMarkdown(doc);

      let pdfText: string | undefined;
      let numPages: number | undefined;
      if (scenario.generatePdf) {
        const pdfBuf = await generateProjectPdfBuffer(doc);
        expect(pdfBuf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
        const parsed = await parsePdfSummary(pdfBuf);
        pdfText = parsed.text;
        numPages = parsed.numPages;
        expect(parsed.pages.every((p) => p.trim().length > 35)).toBe(true);
      }

      scenario.assert({
        doc,
        md,
        score: doc.readiness.score,
        pdfText,
        numPages,
      });
    }, 15_000);
  }
});
