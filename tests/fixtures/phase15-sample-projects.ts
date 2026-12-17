import type { Requirement } from "@/types/analysis";
import type { ExportSourceSnapshot } from "@/types/export-document";

export interface NamedSampleFixture {
  fileBaseName: string;
  sampleCode: "A" | "B" | "C" | "D" | "E" | "F" | "G";
  snapshot: ExportSourceSnapshot;
}

const SAMPLE_DATE_ISO = "2026-12-17T09:00:00.000Z";

function req(
  id: string,
  title: string,
  description: string,
  category: Requirement["category"],
  status: Requirement["status"],
  extras: Partial<Requirement> = {}
): Requirement {
  return {
    id,
    title,
    description,
    category,
    status,
    verificationStatus:
      status === "missing"
        ? "not_applicable"
        : status === "unclear"
          ? "flagged"
          : "verified",
    evidenceQuote: status === "missing" ? null : title,
    evidenceStart: status === "missing" ? null : 0,
    evidenceEnd: status === "missing" ? null : Math.max(1, title.length),
    explanation:
      status === "confirmed"
        ? "Explicitly stated and verified in source request."
        : status === "unclear"
          ? "Mentioned in client request but lacks measurable bounds."
          : "Required decision omitted from client request.",
    provenanceType: "original_request",
    ...extras,
  };
}

export function buildIndependentPhase15Samples(): NamedSampleFixture[] {
  // =========================================================================
  // Sample A: Architecture Portfolio (Independent, compact 2-3 pages)
  // =========================================================================
  const sampleA: ExportSourceSnapshot = {
    projectTitle: "Artisan Architecture Studio Portfolio",
    projectSummary:
      "Clean 5-page editorial portfolio for a residential architecture studio.",
    originalRequest:
      "Build a clean 5-page portfolio website for Artisan Architecture Studio: Home, Project Gallery, Studio Story, Journal, and Contact Inquiry form. No e-commerce or login required. Studio provides all architectural photographs.",
    requirements: [
      req(
        "arch-1",
        "5-Page Editorial Website",
        "Home, Project Gallery, Studio Story, Journal, and Contact Inquiry pages.",
        "pages",
        "confirmed"
      ),
      req(
        "arch-2",
        "Architectural Inquiry Form",
        "Validated contact inquiry form routing project leads to studio email.",
        "features",
        "confirmed"
      ),
      req(
        "arch-3",
        "Studio Photography & Copy Ownership",
        "Architecture studio provides high-resolution photography and project text.",
        "content_ownership",
        "confirmed"
      ),
      req(
        "arch-4",
        "No E-Commerce or Login Portal",
        "Public showcase site only; no online payments or user accounts.",
        "exclusions",
        "confirmed"
      ),
      req(
        "arch-5",
        "Target Launch Week",
        "Confirm preferred launch date and domain registrar access.",
        "timeline",
        "missing"
      ),
    ],
    brief: {
      projectOverview:
        "Clean editorial portfolio website showcasing completed residential and civic architecture projects.",
      objective:
        "Present architectural case studies clearly and convert studio visitors into consultation inquiries.",
      confirmedScope: [
        "Home",
        "Project Gallery",
        "Studio Story",
        "Journal",
        "Contact Inquiry Form",
      ],
      functionalRequirements: [
        "Filterable architectural project gallery",
        "Validated studio consultation inquiry form",
      ],
      designRequirements: [
        "Clean high-whitespace editorial grid highlighting large project imagery",
      ],
      constraintsAndExclusions: ["Excluded — E-commerce checkout and user login"],
      timeline: "To be confirmed",
      responsibilities:
        "To be confirmed (confirm hosting registrar owner during kickoff)",
      contentOwnership:
        "Architecture studio supplies all architectural photographs and case-study text.",
      acceptanceCriteria:
        "All 5 pages render responsively on desktop/mobile and inquiry emails deliver reliably.",
      openDecisions: ["Confirm target launch week"],
    },
    editedBriefFields: [],
    deliverables: [
      {
        id: "arch-d1",
        requirementId: "arch-1",
        title: "5-Page Responsive Portfolio Build",
        isCompleted: true,
        source: "ai",
      },
      {
        id: "arch-d2",
        requirementId: "arch-2",
        title: "Studio Consultation Inquiry Form",
        isCompleted: false,
        source: "ai",
      },
    ],
    questions: [
      {
        id: "arch-q1",
        requirementId: "arch-5",
        question:
          "What is your target launch week for the new portfolio site, and who holds domain registrar access?",
        reason: "Sets final review, hosting setup, and DNS cutover window.",
        priority: "MEDIUM",
        source: "ai",
      },
    ],
    isSavedProject: true,
    hasUnsavedEdits: false,
    scopeRevision: 1,
    exportedAtIso: SAMPLE_DATE_ISO,
  };

  // =========================================================================
  // Sample B: Specialty Coffee Roastery (Unclear aesthetics + MISSING photo ownership)
  // =========================================================================
  const sampleB: ExportSourceSnapshot = {
    projectTitle: "Specialty Coffee Roastery Store",
    projectSummary:
      "Online storefront with product catalog, roast filter, cart, customer accounts, and Stripe checkout.",
    originalRequest:
      "Build an online store for our specialty coffee roastery with a product catalog, roast filter, shopping cart, customer accounts, and Stripe checkout. Needs to feel sleek and launch next month.",
    requirements: [
      req(
        "cof-1",
        "Product Catalog & Roast Filter",
        "Browse single-origin and blend coffees with roast profile filters.",
        "features",
        "confirmed"
      ),
      req(
        "cof-2",
        "Shopping Cart, Customer Accounts & Stripe Checkout",
        "Persistent cart, signed-in order history, and Stripe card payments.",
        "features",
        "confirmed"
      ),
      req(
        "cof-3",
        "Sleek Visual Design Direction",
        "Store should feel sleek and modern; exact typography and references undecided.",
        "design",
        "unclear"
      ),
      req(
        "cof-4",
        "Launch Next Month Window",
        "Relative 'next month' target needs binding go-live calendar date.",
        "timeline",
        "unclear"
      ),
      req(
        "cof-5",
        "Product Photography & SKU Copy Ownership",
        "Who provides roast photos, bag weights, tasting notes, and catalog copy.",
        "content_ownership",
        "missing"
      ),
      req(
        "cof-6",
        "Specific Store Pages & Acceptance Rules",
        "Confirm required legal/shipping pages and checkout acceptance tests.",
        "acceptance_criteria",
        "missing"
      ),
    ],
    brief: {
      projectOverview:
        "Direct-to-consumer e-commerce store for a specialty coffee roastery featuring roast filters, accounts, and Stripe checkout.",
      objective:
        "Enable customers to browse roasts, manage accounts, and complete purchases online via Stripe.",
      confirmedScope: [
        "Product Catalog",
        "Roast Filter",
        "Shopping Cart",
        "Customer Accounts",
        "Stripe Checkout",
      ],
      functionalRequirements: [
        "Roast level and origin catalog filters",
        "Persistent shopping cart and customer accounts",
        "Stripe payment checkout integration",
      ],
      designRequirements: [
        "The client prefers 'feel sleek'. Specific design references and visual guidelines are to be confirmed.",
      ],
      constraintsAndExclusions: ["Excluded — Native iOS or Android mobile apps"],
      timeline:
        "The client indicated 'launch next month'. The exact launch date is to be confirmed.",
      responsibilities: "To be confirmed",
      contentOwnership: "Roastery expected to supply photos (Not confirmed in request)",
      acceptanceCriteria: "To be confirmed",
      openDecisions: [
        "Confirm exact launch date next month",
        "Confirm who supplies product photography and roast descriptions",
      ],
    },
    editedBriefFields: [],
    deliverables: [
      {
        id: "cof-d1",
        requirementId: "cof-1",
        title: "Coffee Catalog & Roast Profile Filter UI",
        isCompleted: false,
        source: "ai",
      },
      {
        id: "cof-d2",
        requirementId: "cof-2",
        title: "Cart, Customer Accounts & Stripe Checkout",
        isCompleted: false,
        source: "ai",
      },
    ],
    questions: [
      {
        id: "cof-q1",
        requirementId: "cof-5",
        question:
          "Who will supply product photography, roast notes, and SKU pricing data?",
        reason: "Catalog setup depends on finalized imagery and product metadata.",
        priority: "HIGH",
        source: "ai",
      },
      {
        id: "cof-q2",
        requirementId: "cof-4",
        question: "What is your exact target launch date next month?",
        reason: "Locks engineering sprint and checkout UAT schedule.",
        priority: "HIGH",
        source: "ai",
      },
      {
        id: "cof-q3",
        requirementId: "cof-3",
        question:
          "Can you share 2–3 reference stores that reflect the 'sleek' look you prefer?",
        reason: "Avoids subjective rework during storefront UI design.",
        priority: "MEDIUM",
        source: "ai",
      },
    ],
    isSavedProject: true,
    hasUnsavedEdits: false,
    scopeRevision: 1,
    exportedAtIso: SAMPLE_DATE_ISO,
  };

  // =========================================================================
  // Sample C: Telehealth Video Clinic (100% healthcare domain + genuine open conflicts)
  // =========================================================================
  const sampleC: ExportSourceSnapshot = {
    projectTitle: "Telehealth Video Clinic Portal",
    projectSummary:
      "Patient-clinician video consultation portal with scheduling, EHR intake, and conflicted billing/deadline rules.",
    originalRequest:
      "Build a Telehealth Video Clinic portal with HD video consultations, digital patient intake forms, clinician availability calendar, and automated SMS reminders. Collect flat $65 self-pay fees online at booking and launch within 6 weeks. Follow-up: Support only insurance claim verification with zero online card collection at booking; extend go-live by 4 weeks for HIPAA security review.",
    requirements: [
      req(
        "med-1",
        "HD Video Consultation Rooms",
        "WebRTC encrypted 1:1 clinician-patient video rooms.",
        "features",
        "confirmed"
      ),
      req(
        "med-2",
        "Digital Patient Intake & Consent Forms",
        "Pre-visit medical history and consent signature capture.",
        "features",
        "confirmed"
      ),
      req(
        "med-3",
        "Self-Pay Consultation Fee Billing ($65 Online)",
        "Collect $65 flat consultation fee via patient card billing upon booking.",
        "budget",
        "confirmed"
      ),
      req(
        "med-4",
        "6-Week Clinic Launch Target",
        "Deploy clinic MVP within 6 weeks.",
        "timeline",
        "confirmed"
      ),
      req(
        "med-5",
        "HIPAA Business Associate Agreement Scope",
        "Confirm which cloud vendor hosts encrypted call recordings and signed BAAs.",
        "constraints",
        "missing"
      ),
    ],
    brief: {
      projectOverview:
        "Telehealth Video Clinic platform enabling scheduled virtual medical visits, pre-visit intake, and clinician calendar management.",
      objective:
        "Launch a compliant virtual care clinic handling video visits, self-pay consultation billing, and automated reminders.",
      confirmedScope: [
        "HD Video Consultations",
        "Digital Patient Intake Forms",
        "Self-Pay Consultation Billing",
        "Clinician Calendar",
      ],
      functionalRequirements: [
        "Encrypted 1:1 HD video consultation rooms",
        "Digital pre-visit patient intake and consent workflow",
        "Self-pay $65 online patient billing at booking",
      ],
      designRequirements: [
        "Accessible, high-readability clinical booking interface for elderly patients",
      ],
      constraintsAndExclusions: ["Excluded — Native tablet kiosk mode"],
      timeline: "6 weeks from kickoff",
      responsibilities:
        "Clinic supplies licensed clinician credentials and medical intake copy; Team builds platform.",
      contentOwnership:
        "Clinic owns medical intake wording and consent policy templates.",
      acceptanceCriteria:
        "Self-pay $65 patient billing completes prior to video consultation unlock and intake forms store cleanly.",
      openDecisions: ["Confirm HIPAA BAA cloud storage responsibility"],
    },
    editedBriefFields: [],
    deliverables: [
      {
        id: "med-d1",
        requirementId: "med-1",
        title: "Encrypted WebRTC Video Consultation Flow",
        isCompleted: false,
        source: "ai",
      },
      {
        id: "med-d2",
        requirementId: "med-2",
        title: "Digital Patient Intake & Consent Module",
        isCompleted: false,
        source: "ai",
      },
      {
        id: "med-d3",
        requirementId: "med-3",
        title: "Self-Pay $65 Patient Card Checkout Flow",
        isCompleted: false,
        source: "ai",
      },
    ],
    questions: [
      {
        id: "med-q1",
        requirementId: "med-5",
        question:
          "Which cloud infrastructure vendor will sign the clinic's HIPAA BAA?",
        reason: "Mandatory before deploying production PHI workflows.",
        priority: "HIGH",
        source: "ai",
      },
    ],
    contradictions: [
      {
        id: "med-c1",
        dedupeKey: "payment_mode:selfpay_vs_insurance",
        affectedRequirementId: "med-3",
        affectedSourceRequirementId: "med-3",
        category: "functional_requirements",
        subtype: "inclusion_exclusion",
        title: "Self-Pay Card Billing vs Insurance-Only Booking",
        explanation:
          "Original request required $65 self-pay online card collection at booking; follow-up required insurance claim verification only with zero upfront card collection.",
        impactSummary:
          "Changes booking checkout architecture, patient billing deliverable, and payment acceptance criteria.",
        severity: "critical",
        severityReason: "Blocks core payment and appointment confirmation architecture.",
        suggestedQuestion:
          "Should MVP launch with insurance claim verification only or include $65 self-pay card checkout?",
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
            messageId: "med-m1",
            answerId: null,
            sourceSequence: 1,
            sourceLabel: "Original Request",
            evidenceQuote: "Collect flat $65 self-pay fees online at booking",
            evidenceStart: 0,
            evidenceEnd: 49,
          },
          {
            role: "later",
            sourceType: "client_message",
            messageId: "med-m2",
            answerId: null,
            sourceSequence: 2,
            sourceLabel: "Clinic Follow-Up",
            evidenceQuote:
              "Support only insurance claim verification with zero online card collection at booking",
            evidenceStart: 0,
            evidenceEnd: 85,
          },
        ],
      },
      {
        id: "med-c2",
        dedupeKey: "timeline:6weeks_vs_10weeks",
        affectedRequirementId: "med-4",
        affectedSourceRequirementId: "med-4",
        category: "timeline",
        subtype: "deadline",
        title: "6-Week vs 10-Week Clinic Launch Timeline",
        explanation:
          "Initial brief requested a 6-week launch, whereas the follow-up added a 4-week extension for HIPAA security review.",
        impactSummary: "Directly shifts milestone deadlines and UAT schedule.",
        severity: "high",
        severityReason: "Shifts total delivery schedule by 4 weeks.",
        suggestedQuestion:
          "Confirm whether the target clinic go-live date is Week 6 or Week 10 post-HIPAA review.",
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
            messageId: "med-m1",
            answerId: null,
            sourceSequence: 1,
            sourceLabel: "Original Request",
            evidenceQuote: "launch within 6 weeks",
            evidenceStart: 0,
            evidenceEnd: 21,
          },
          {
            role: "later",
            sourceType: "client_message",
            messageId: "med-m2",
            answerId: null,
            sourceSequence: 2,
            sourceLabel: "Clinic Follow-Up",
            evidenceQuote: "extend go-live by 4 weeks for HIPAA security review",
            evidenceStart: 0,
            evidenceEnd: 51,
          },
        ],
      },
    ],
    isSavedProject: true,
    hasUnsavedEdits: false,
    scopeRevision: 2,
    exportedAtIso: SAMPLE_DATE_ISO,
  };

  // =========================================================================
  // Sample D: B2B SaaS Client Portal (Approved Clarifications + Zero Stale Placeholders)
  // =========================================================================
  const sampleD: ExportSourceSnapshot = {
    projectTitle: "Acme Enterprise B2B Client Portal",
    projectSummary:
      "Multi-tenant B2B SaaS account portal with SAML SSO, invoice history, and client-confirmed branding & launch schedule.",
    originalRequest:
      "Build a B2B SaaS client portal where enterprise customers view usage metrics, download PDF invoices, and invite team members via SAML SSO. Visual styling and launch date need follow-up confirmation.",
    requirements: [
      req(
        "saas-1",
        "SAML SSO & Team Member Invites",
        "Enterprise workspace admins invite members and authenticate via Okta/Azure SAML SSO.",
        "features",
        "confirmed"
      ),
      req(
        "saas-2",
        "Usage Analytics & Invoice Downloads",
        "Account dashboard showing monthly API quota usage and downloadable GST/VAT invoices.",
        "features",
        "confirmed"
      ),
      req(
        "saas-3",
        "High-Contrast Slate Brand Design",
        "Apply Acme Slate & Teal design tokens, Inter typography, and clean density matching Acme Brand Kit v3.",
        "design",
        "confirmed",
        {
          provenanceType: "clarification_answer",
          sourceAnswerId: "saas-ans-1",
          evidenceQuote: "Acme Brand Kit v3",
          evidenceStart: null,
          evidenceEnd: null,
          explanation:
            "Verified from approved client clarification response and approved into project scope.",
        }
      ),
      req(
        "saas-4",
        "January 24 Go-Live Date Locked",
        "Production launch confirmed for January 24, 2027 including 5 business days of enterprise UAT.",
        "timeline",
        "confirmed",
        {
          provenanceType: "clarification_answer",
          sourceAnswerId: "saas-ans-2",
          evidenceQuote: "January 24, 2027",
          evidenceStart: null,
          evidenceEnd: null,
          explanation:
            "Verified from approved client clarification response and approved into project scope.",
        }
      ),
      req(
        "saas-5",
        "Brand Kit Assets & Acceptance Sign-Off",
        "Client supplies Brand Kit SVG logos; SSO login + invoice download pass UAT on staging.",
        "acceptance_criteria",
        "confirmed",
        {
          provenanceType: "clarification_answer",
          sourceAnswerId: "saas-ans-3",
          evidenceQuote: "passes Okta test SSO and invoice download UAT",
          evidenceStart: null,
          evidenceEnd: null,
          explanation:
            "Verified from approved client clarification response and approved into project scope.",
        }
      ),
    ],
    brief: {
      projectOverview:
        "Self-service B2B SaaS portal empowering enterprise account teams to track usage, manage seats, and retrieve billing records.",
      objective:
        "Reduce account-management support tickets by letting B2B tenants self-manage SSO seats and billing invoices.",
      confirmedScope: [
        "SAML SSO Authentication",
        "Usage Quota Dashboard",
        "Downloadable PDF Invoices",
      ],
      functionalRequirements: [
        "Okta/Azure AD SAML 2.0 Single Sign-On and seat management",
        "Monthly tenant usage breakdown and PDF invoice archive",
      ],
      // Deliberately retain an old AI placeholder in input snapshot to verify synchronization strips it cleanly!
      designRequirements: [
        "Visual preferences unclear — style guide pending confirmation.",
      ],
      constraintsAndExclusions: ["Excluded — Self-serve credit card plan downgrades"],
      timeline: "To be confirmed",
      responsibilities:
        "Client provides Okta test metadata and brand assets; Engineering delivers portal and UAT staging.",
      contentOwnership:
        "Client owns Acme Brand Kit v3 SVGs, copy, and SAML IdP certificates.",
      acceptanceCriteria: "To be confirmed",
      openDecisions: ["Confirm target go-live window", "Confirm brand style references"],
    },
    editedBriefFields: [],
    deliverables: [
      {
        id: "saas-d1",
        requirementId: "saas-1",
        title: "SAML 2.0 SSO & Workspace Seat Management",
        isCompleted: true,
        source: "ai",
      },
      {
        id: "saas-d2",
        requirementId: "saas-2",
        title: "Usage Dashboard & Invoice Archive",
        isCompleted: false,
        source: "ai",
      },
      {
        id: "saas-d3",
        requirementId: "saas-3",
        title: "Acme Brand Kit v3 UI Theme Application",
        isCompleted: false,
        source: "ai",
      },
    ],
    questions: [
      {
        id: "saas-q1",
        stableQuestionId: "saas-sq1",
        requirementId: "saas-3",
        question: "Which visual brand kit or style guide should the portal follow?",
        reason: "Eliminates UI design rework.",
        priority: "HIGH",
        source: "ai",
      },
      {
        id: "saas-q2",
        stableQuestionId: "saas-sq2",
        requirementId: "saas-4",
        question: "What is your confirmed target launch date?",
        reason: "Locks engineering sprint plan.",
        priority: "HIGH",
        source: "ai",
      },
    ],
    approvedClarifications: [
      {
        answerId: "saas-ans-1",
        stableQuestionId: "saas-sq1",
        targetSourceRequirementId: "saas-3",
        questionText: "Which visual brand kit or style guide should the portal follow?",
        answerText:
          "Use Acme Brand Kit v3 (high-contrast Slate & Teal palette with Inter font).",
        approvedAt: "2026-12-17T08:10:00.000Z",
      },
      {
        answerId: "saas-ans-2",
        stableQuestionId: "saas-sq2",
        targetSourceRequirementId: "saas-4",
        questionText: "What is your confirmed target launch date?",
        answerText:
          "January 24, 2027, including 5 business days of enterprise UAT.",
        approvedAt: "2026-12-17T08:12:00.000Z",
      },
      {
        answerId: "saas-ans-3",
        stableQuestionId: "saas-sq3",
        targetSourceRequirementId: "saas-5",
        questionText: "What acceptance criteria sign-off is required before go-live?",
        answerText:
          "Portal passes Okta test SSO and invoice download UAT on staging without errors.",
        approvedAt: "2026-12-17T08:15:00.000Z",
      },
    ],
    isSavedProject: true,
    hasUnsavedEdits: false,
    scopeRevision: 3,
    exportedAtIso: SAMPLE_DATE_ISO,
  };

  // =========================================================================
  // Sample E: Logistics Fleet Dashboard (With Explicit Team Manual Edits)
  // =========================================================================
  const sampleE: ExportSourceSnapshot = {
    projectTitle: "Vanguard Logistics Fleet Dashboard",
    projectSummary:
      "Real-time GPS fleet dispatch console with route alerts, driver shifts, and team-edited SLA specifications.",
    originalRequest:
      "Create a live Logistics Fleet Dashboard showing active trucks on a map, driver shift logs, and geofence delay alerts. Needs high reliability for 150 active vehicles.",
    requirements: [
      req(
        "log-1",
        "Live GPS Truck Tracking Map",
        "Display 150 active vehicles with live coordinates and status pins.",
        "features",
        "confirmed"
      ),
      req(
        "log-2",
        "Geofence & Delay Alert Notifications",
        "Trigger dispatcher alerts when vehicles breach route geofences or delay > 15 min.",
        "features",
        "confirmed"
      ),
      req(
        "log-3",
        "150-Vehicle Telemetry Throughput Constraint",
        "Handle sustained telemetry updates across 150 active trucks concurrently.",
        "constraints",
        "confirmed"
      ),
      req(
        "log-4",
        "GPS Polling Interval Confirmation",
        "Confirm hardware tracker ping frequency (5-second vs 15-second interval).",
        "constraints",
        "unclear"
      ),
      req(
        "log-5",
        "Dispatcher Escalation SLA Rules",
        "Confirm weekend incident escalation contacts for logistics operators.",
        "responsibilities",
        "missing"
      ),
    ],
    brief: {
      projectOverview:
        "Real-time operational fleet command center tracking 150 commercial trucks, route compliance, and shift handoffs.",
      objective:
        "Cut dispatcher response time on delayed shipments by 40% via real-time geofence telemetry.",
      confirmedScope: [
        "150-Vehicle Live Tracking Map",
        "Geofence & Delay Alerts",
        "Driver Shift Export",
      ],
      functionalRequirements: [
        "Live multi-vehicle GPS map view with route polyline overlays",
        "Automated geofence breach and >15 min delay alerting",
      ],
      designRequirements: [
        "High-contrast dispatch wallboard mode legible in low-light control rooms",
      ],
      constraintsAndExclusions: [
        "Telemetry stream reliability across 150 concurrent fleet trackers",
        "99.9% dispatch console uptime SLA during freight operating hours",
        "Excluded — Automated payroll disbursements inside dashboard",
      ],
      timeline: "8 weeks (Phase 1 pilot launch March 1, 2027)",
      responsibilities:
        "Fleet ops supplies GPS tracker API keys; Engineering builds dashboard and shift CSV exports.",
      contentOwnership:
        "Vanguard Logistics owns telematics data, depot coordinates, and dispatch SOP documents.",
      acceptanceCriteria:
        "Load test sustains 150 simulated trucks emitting updates cleanly with sub-2s alert delivery.",
      openDecisions: [
        "Confirm 5-second vs 15-second GPS tracker polling cadence",
      ],
    },
    editedBriefFields: [
      "projectOverview",
      "objective",
      "timeline",
      "acceptanceCriteria",
    ],
    deliverables: [
      {
        id: "log-d1",
        requirementId: "log-1",
        title: "Real-Time 150-Vehicle GPS Map Console",
        isCompleted: true,
        source: "ai",
        isEdited: true,
      },
      {
        id: "log-d2",
        requirementId: "log-2",
        title: "Geofence Breach & Delay Alert Engine",
        isCompleted: false,
        source: "ai",
      },
      {
        id: "log-d3",
        requirementId: "manual",
        title: "Driver Shift Compliance CSV Export Package",
        isCompleted: true,
        source: "manual",
      },
    ],
    questions: [
      {
        id: "log-q1",
        requirementId: "log-4",
        question:
          "Should GPS telematics polling default to 5-second or 15-second intervals?",
        reason: "Determines WebSocket message volume and cloud sizing.",
        priority: "HIGH",
        source: "ai",
        isEdited: true,
      },
      {
        id: "log-q2",
        requirementId: "log-5",
        question:
          "Who serves as primary dispatcher escalation contact for weekend incidents?",
        reason: "Defines weekend operational support handoff.",
        priority: "MEDIUM",
        source: "manual",
      },
    ],
    isSavedProject: true,
    hasUnsavedEdits: true,
    scopeRevision: 4,
    exportedAtIso: SAMPLE_DATE_ISO,
  };

  // =========================================================================
  // Sample F: Enterprise Multi-Tenant Operations Suite (Complex multi-page brief)
  // =========================================================================
  const entModules: Array<{ title: string; desc: string; cat: Requirement["category"]; status: Requirement["status"] }> = [
    { title: "Multi-Tenant Organization Isolation", desc: "Strict tenant row-level isolation across workspaces and audit logs.", cat: "features", status: "confirmed" },
    { title: "Role-Based Access Control (RBAC)", desc: "Owner, Auditor, Operator, and Read-Only scoped permission sets.", cat: "features", status: "confirmed" },
    { title: "SCIM Directory Sync", desc: "Automated user provisioning and deprovisioning from Okta/Entra.", cat: "features", status: "confirmed" },
    { title: "Immutable Audit Event Ledger", desc: "Tamper-evident security event log with JSON/CSV compliance exports.", cat: "features", status: "confirmed" },
    { title: "Signed Outbound Webhooks", desc: "HMAC-SHA256 webhook delivery with exponential retry backoff.", cat: "features", status: "confirmed" },
    { title: "API Rate-Limit Quota Console", desc: "Per-tenant request burst budgets and 429 usage dashboards.", cat: "features", status: "confirmed" },
    { title: "Approval Workflow Engine", desc: "Dual-approval gate for sensitive production configuration changes.", cat: "features", status: "confirmed" },
    { title: "Multi-Region Data Residency Selector", desc: "Support US-East and EU-Central workspace pinning.", cat: "constraints", status: "confirmed" },
    { title: "SOC 2 Type II Encryption Controls", desc: "TLS 1.3 in transit and KMS-managed keys at rest.", cat: "constraints", status: "confirmed" },
    { title: "Scheduled Compliance Report Exports", desc: "Weekly PDF & CSV compliance summaries delivered to tenant admins.", cat: "features", status: "confirmed" },
    { title: "Enterprise Incident Status Banner", desc: "Real-time regional health indicator inside admin header.", cat: "pages", status: "confirmed" },
    { title: "Custom Branded Email Templates", desc: "Per-tenant custom SPF/DKIM invitation and alert emails.", cat: "features", status: "confirmed" },
    { title: "Automated Billing Usage Metering", desc: "Hourly metering sync for enterprise seat & API overages.", cat: "features", status: "confirmed" },
    { title: "Sandbox Staging Environment Switcher", desc: "Non-production sandbox toggle for customer API integration testing.", cat: "features", status: "confirmed" },
    { title: "No Air-Gapped On-Premise Installer", desc: "Cloud SaaS deployment only; no self-hosted Docker appliance in Phase 1.", cat: "exclusions", status: "confirmed" },
    { title: "99.95% Uptime Operational SLA Target", desc: "Contractual uptime commitment with quarterly SLA credit reporting.", cat: "constraints", status: "confirmed" },
    { title: "Data Retention Window Per Region", desc: "Confirm whether EU audit logs auto-purge after 365 days or 7 years.", cat: "constraints", status: "unclear" },
    { title: "Disaster Recovery RPO/RTO Targets", desc: "Specify formal Recovery Point and Recovery Time objectives.", cat: "acceptance_criteria", status: "missing" },
    { title: "Quarterly Penetration Testing Owner", desc: "Confirm whether vendor or enterprise security team funds pen testing.", cat: "responsibilities", status: "missing" },
    { title: "Master Services Agreement Sign-Off Timeline", desc: "Confirm legal review target date ahead of production rollout.", cat: "timeline", status: "missing" },
  ];

  const sampleF: ExportSourceSnapshot = {
    projectTitle: "Sentinel Enterprise Multi-Tenant Operations Suite",
    projectSummary:
      "Enterprise multi-tenant governance, RBAC, SCIM, audit ledger, webhook delivery, and regional compliance platform.",
    originalRequest:
      "Build Sentinel Enterprise Operations Suite supporting multi-tenant isolation, RBAC, SCIM sync, immutable audit logs, HMAC webhooks, quota console, dual-approval workflows, US/EU residency, SOC 2 controls, and 99.95% uptime SLA. Cloud SaaS only — no air-gapped on-premise installer in Phase 1.",
    requirements: entModules.map((m, i) =>
      req(`ent-${i + 1}`, m.title, m.desc, m.cat, m.status)
    ),
    brief: {
      projectOverview:
        "Cloud-native enterprise governance and tenant operations suite designed for regulated B2B software organizations.",
      objective:
        "Provide enterprise security teams with centralized RBAC, SCIM provisioning, tamper-evident audit logging, and regional compliance controls.",
      confirmedScope: entModules
        .filter((m) => m.status === "confirmed" && m.cat !== "exclusions")
        .slice(0, 8)
        .map((m) => m.title),
      functionalRequirements: entModules
        .filter((m) => m.cat === "features" && m.status === "confirmed")
        .map((m) => `${m.title}: ${m.desc}`),
      designRequirements: [
        "Dense high-contrast enterprise operations console with keyboard-accessible tables",
      ],
      constraintsAndExclusions: [
        "US-East and EU-Central regional data residency support",
        "SOC 2 Type II encryption in transit and at rest",
        "99.95% operational uptime SLA reporting",
        "Excluded — Air-gapped on-premise Docker installer",
      ],
      timeline: "To be confirmed",
      responsibilities: "To be confirmed",
      contentOwnership:
        "Tenant administrators own identity directory configurations and compliance export retention policies.",
      acceptanceCriteria: "To be confirmed",
      openDecisions: [
        "Confirm EU audit log retention policy (365 days vs 7 years)",
        "Confirm DR RPO/RTO acceptance benchmarks",
      ],
    },
    editedBriefFields: [],
    deliverables: Array.from({ length: 12 }, (_, idx) => ({
      id: `ent-d${idx + 1}`,
      requirementId: `ent-${idx + 1}`,
      title: `${entModules[idx].title} Package`,
      isCompleted: idx < 4,
      source: "ai" as const,
    })),
    questions: [
      {
        id: "ent-q1",
        requirementId: "ent-18",
        question:
          "What contractual RPO and RTO disaster recovery targets are required for UAT sign-off?",
        reason: "Dictates multi-region database replication topology.",
        priority: "HIGH",
        source: "ai",
      },
      {
        id: "ent-q2",
        requirementId: "ent-17",
        question:
          "Should EU workspace audit logs be archived for 365 days or 7 years?",
        reason: "Determines GDPR storage lifecycle automation.",
        priority: "HIGH",
        source: "ai",
      },
      {
        id: "ent-q3",
        requirementId: "ent-19",
        question:
          "Will the enterprise security team or our engineering vendor commission and fund the quarterly penetration tests?",
        reason: "Allocates recurring quarterly security testing responsibility and cost ownership.",
        priority: "MEDIUM",
        source: "ai",
      },
    ],
    isSavedProject: true,
    hasUnsavedEdits: false,
    scopeRevision: 2,
    exportedAtIso: SAMPLE_DATE_ISO,
  };

  // =========================================================================
  // Sample G: Hindi-English Civic Services Portal (₹4,50,000 budget, Bilingual UI, Clean Constraints/Exclusions, Honest <100 Readiness)
  // =========================================================================
  const sampleG: ExportSourceSnapshot = {
    projectTitle: "ग्रामीण डिजिटल सेवा पोर्टल — Bilingual Civic Portal (₹4,50,000)",
    projectSummary:
      "Hindi & English bilingual citizen services and grievance tracking portal within a ₹4,50,000 budget cap.",
    originalRequest:
      "Build a bilingual Hindi (हिंदी) & English Civic Services Portal with citizen grievance submission, certificate tracking ID lookup, status dashboard https://gateway.example.in/v2/citizens/portal/applications/verify?locale=hi-IN&mode=production, and ₹4,50,000 fixed project budget cap. Hindi & English UI is mandatory. Exclude Aadhaar biometric e-KYC integration in Phase 1.",
    requirements: [
      req(
        "civ-1",
        "हिंदी एवं अंग्रेज़ी द्विभाषी नागरिक पोर्टल (Bilingual UI)",
        "Full bilingual Devanagari Hindi and English user interface across citizen application and grievance forms.",
        "features",
        "confirmed"
      ),
      req(
        "civ-2",
        "शिकायत पंजीकरण एवं ट्रैकिंग पोर्टल (Grievance & Status Lookup)",
        "Citizens submit service grievances and track ticket status via reference endpoint https://gateway.example.in/v2/citizens/portal/applications/verify?locale=hi-IN&mode=production.",
        "features",
        "confirmed"
      ),
      req(
        "civ-3",
        "निश्चित बजट सीमा ₹4,50,000 (Fixed Project Budget Cap)",
        "Approved total Phase 1 budget allocation capped at ₹4,50,000.",
        "budget",
        "confirmed"
      ),
      req(
        "civ-4",
        "Exclude Aadhaar Biometric e-KYC in Phase 1",
        "Biometric e-KYC verification is explicitly excluded from Phase 1 delivery.",
        "exclusions",
        "confirmed"
      ),
      req(
        "civ-5",
        "Accessibility & Mobile Browser Standard",
        "Clarify whether WCAG 2.1 AA compliance and low-bandwidth 3G targets apply.",
        "constraints",
        "unclear"
      ),
      req(
        "civ-6",
        "Target Rollout Deadline & Acceptance Sign-Off",
        "Confirm district pilot launch date and departmental acceptance testing sign-off criteria.",
        "timeline",
        "missing"
      ),
    ],
    brief: {
      projectOverview:
        "Bilingual Hindi (हिंदी) and English digital citizen service portal supporting grievance submission and live application tracking.",
      objective:
        "Enable rural and urban citizens to submit applications and track status in Hindi or English reliably.",
      confirmedScope: [
        "Bilingual Hindi & English Citizen Portal",
        "Citizen Grievance Intake & Tracking",
      ],
      functionalRequirements: [
        "हिंदी एवं अंग्रेज़ी द्विभाषी नागरिक फॉर्म एवं डैशबोर्ड",
        "Public application status tracking lookup via gateway verification endpoint",
      ],
      designRequirements: [
        "Hindi (हिंदी) & English bilingual UI toggle required on every citizen screen",
      ],
      // Mixed constraint + exclusion items intentionally test semantic classification!
      constraintsAndExclusions: [
        "Fixed budget cap ₹4,50,000",
        "Hindi + English UI required",
        "Excluded — Aadhaar biometric e-KYC integration in Phase 1",
      ],
      timeline: "To be confirmed",
      responsibilities:
        "To be confirmed (confirm district IT hosting and NIC domain approval owner)",
      contentOwnership:
        "To be confirmed (confirm official Hindi/English translation review owner)",
      acceptanceCriteria: "To be confirmed",
      openDecisions: [
        "Confirm district pilot launch date and accessibility target",
      ],
    },
    editedBriefFields: [],
    deliverables: [
      {
        id: "civ-d1",
        requirementId: "civ-1",
        title: "हिंदी एवं अंग्रेज़ी (Bilingual) Citizen Form UI",
        isCompleted: false,
        source: "ai",
      },
      {
        id: "civ-d2",
        requirementId: "civ-2",
        title: "Grievance Submission & Application Tracking Flow",
        isCompleted: false,
        source: "ai",
      },
    ],
    questions: [
      {
        id: "civ-q1",
        requirementId: "civ-6",
        question:
          "What is the target rollout date for the district pilot, and which departmental lead signs off acceptance tests?",
        reason: "Required to establish delivery milestones and Phase 1 testing sign-off.",
        priority: "HIGH",
        source: "ai",
      },
      {
        id: "civ-q2",
        requirementId: "civ-5",
        question:
          "Should the portal conform to WCAG 2.1 AA accessibility and GIGW standards?",
        reason: "Impacts Devanagari typography contrast and screen-reader testing.",
        priority: "MEDIUM",
        source: "ai",
      },
    ],
    isSavedProject: true,
    hasUnsavedEdits: false,
    scopeRevision: 1,
    exportedAtIso: SAMPLE_DATE_ISO,
  };

  return [
    {
      sampleCode: "A",
      fileBaseName: "01_Sample_A_Architecture_Studio_Portfolio",
      snapshot: sampleA,
    },
    {
      sampleCode: "B",
      fileBaseName: "02_Sample_B_Specialty_Coffee_Roastery",
      snapshot: sampleB,
    },
    {
      sampleCode: "C",
      fileBaseName: "03_Sample_C_Telehealth_Video_Clinic_Conflicts",
      snapshot: sampleC,
    },
    {
      sampleCode: "D",
      fileBaseName: "04_Sample_D_B2B_SaaS_Portal_Approved_Clarifications",
      snapshot: sampleD,
    },
    {
      sampleCode: "E",
      fileBaseName: "05_Sample_E_Logistics_Fleet_Manual_Edits",
      snapshot: sampleE,
    },
    {
      sampleCode: "F",
      fileBaseName: "06_Sample_F_Enterprise_Operations_Suite",
      snapshot: sampleF,
    },
    {
      sampleCode: "G",
      fileBaseName: "07_Sample_G_Hindi_English_Civic_Portal",
      snapshot: sampleG,
    },
  ];
}
