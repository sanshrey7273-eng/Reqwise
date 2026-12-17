import { formatUtcDateLabel } from "@/lib/formatters/date";
import {
  formatDistinctRequirementLine,
  sanitizeExportText,
} from "@/lib/export/export-privacy";
import { inferQuestionPriority } from "@/lib/formatters/question-prioritizer";
import { normalizeAndConsolidateDeliverables } from "@/lib/formatters/checklist-generator";
import { calculateProjectReadiness } from "@/lib/readiness/readiness-calculator";
import { collectSafeDisputedRequirementIds } from "@/lib/verification/conflict-requirement-match";
import {
  extractFunctionalClausesFromScopeText,
  isPlaceholderOrStaleLine,
} from "@/lib/workspace/clarification-sync";
import { reconcileProjectState } from "@/lib/workspace/project-state-reconciler";
import type {
  ClarificationPriority,
  Requirement,
  RequirementCategory,
} from "@/types/analysis";
import type {
  ContradictionResolutionAction,
  WorkspaceContradictionItem,
} from "@/types/contradiction";
import type {
  ExportActiveConflictEntry,
  ExportApprovedDecisionEntry,
  ExportDeliverableEntry,
  ExportDocument,
  ExportOpenDecisionRow,
  ExportQuestionEntry,
  ExportRequirementEntry,
  ExportResponsibilityRow,
  ExportReviewedConflictDecisionEntry,
  ExportSourceDetailLabel,
  ExportSourceLabel,
  ExportSourceSnapshot,
  ExportTimelineBudgetSummary,
} from "@/types/export-document";
import type { BriefFieldKey } from "@/types/workspace";

const CATEGORY_LABELS: Record<RequirementCategory, string> = {
  objective: "Objective",
  project_type: "Project Type",
  scope: "Scope",
  pages: "Pages & Structure",
  features: "Features",
  design: "Design & Brand",
  content_ownership: "Content Ownership",
  timeline: "Timeline",
  budget: "Budget",
  constraints: "Technical & Constraints",
  responsibilities: "Responsibilities",
  acceptance_criteria: "Acceptance Criteria",
  exclusions: "Exclusions",
};

const PRIORITY_RANK: Record<ClarificationPriority, number> = {
  HIGH: 0,
  MEDIUM: 1,
  LOW: 2,
};

const PRIORITY_DISPLAY: Record<ClarificationPriority, "High" | "Medium" | "Low"> =
  {
    HIGH: "High",
    MEDIUM: "Medium",
    LOW: "Low",
  };

const ACTION_LABELS: Record<ContradictionResolutionAction, string> = {
  accept_earlier: "Kept Earlier Statement",
  accept_later: "Accepted Revised Statement",
  accept_revised: "Applied Approved Client Answer",
  manual_clarified: "Confirmed Reviewed Decision",
  request_clarification: "Requested Client Clarification",
  dismiss_false_positive: "Dismissed as Compatible",
  superseded_by_reanalysis: "Superseded During Re-Analysis",
};

const STOPWORD_TOKENS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "will", "must", "need",
  "have", "into", "over", "under", "within", "before", "after", "only", "more",
  "page", "pages", "site", "website", "app", "application", "portal", "project",
  "client", "user", "users", "system", "platform", "online", "support", "fixed",
  "phase", "scope", "issue", "item", "items", "date", "dates", "launch",
  "patient", "patients", "clinic", "telehealth", "consultation", "consultations",
  "booking", "room", "rooms", "flow", "workflow", "service", "services", "management",
]);

function isPlaceholderText(text: string | undefined | null): boolean {
  return isPlaceholderOrStaleLine(text);
}

function normalizeDedupeKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f]+/g, " ")
    .trim();
}

function extractSignificantWords(text: string): string[] {
  return normalizeDedupeKey(text)
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOPWORD_TOKENS.has(w));
}

const SEMANTIC_FILLER_TOKENS = new Set([
  "excluded", "exclude", "out", "scope", "only", "no", "not", "included",
  "without", "fixed", "project", "budget", "cap", "allocation", "ceiling",
  "support", "supporting", "required", "require", "system", "module", "flow",
  "package", "feature", "features", "item", "items", "page", "pages", "screen",
  "screens", "portal", "website", "site", "app", "application", "platform",
  "phase", "phase1", "delivery", "operational", "technical", "constraints",
  "target", "confirmed", "public", "showcase", "validated", "online", "digital",
  "user", "users", "client", "citizen", "every", "across", "full", "all",
  "clear", "clean", "and", "the", "for", "with", "via", "from", "into", "over",
  "functionality", "explicitly", "agreed", "decision", "requirement", "requirements",
  "capability", "capabilities", "needed", "human", "engineer", "resolution",
  "customer", "customers", "visitor", "visitors", "accounts", "account", "exclusions", "exclusion",
]);

function normalizeSemanticToken(raw: string): string {
  const token = raw.toLowerCase().trim();
  if (token === "ecommerce" || token === "e-commerce") return "ecommerce";
  if (token === "payments" || token === "payment" || token === "checkout") return "payment";
  if (token === "accounts" || token === "account" || token === "login" || token === "signin") return "login";
  if (token === "consultations" || token === "consultation" || token === "inquiry" || token === "inquiries") return "inquiry";
  if (token === "trackers" || token === "tracking" || token === "lookup") return "tracking";
  if (token === " हिंदी " || token === "हिंदी" || token === "hindi" || token === "devanagari") return "hindi";
  if (token === "अंग्रेज़ी" || token === "अंग्रेजी" || token === "english") return "english";
  if (token === "द्विभाषी" || token === "bilingual" || token === "multilingual") return "bilingual";
  if (token === "नागरिक" || token === "citizens") return "citizen";
  if (token === "शिकायत" || token === "grievances") return "grievance";
  if (token === "residency" || token === "regional" || token === "region") return "residency";
  if (token === "encryption" || token === "encrypted") return "encryption";
  if (token === "on-premise" || token === "onpremise" || token === "self-hosted" || token === "appliance") return "onpremise";
  if (token === "uptime" || token === "availability") return "uptime";
  if (token === "concurrently" || token === "concurrent") return "concurrent";
  if (token === "4,50,000" || token === "450,000" || token === "450000") return "450000";
  return token;
}

function extractSemanticTokens(text: string): { tokens: string[]; numbers: string[] } {
  const cleaned = text
    .replace(/₹\s*([\d,]+)/g, (_, n: string) => ` num_${n.replace(/,/g, "")} `)
    .replace(/(\d+(?:\.\d+)?)%/g, " pct_$1 ")
    .replace(/\be-commerce\b/gi, "ecommerce")
    .replace(/\bon-premise\b/gi, "onpremise")
    .replace(/\bself-hosted\b/gi, "onpremise")
    .replace(/\be-kyc\b/gi, "ekyc");

  const rawWords = cleaned
    .toLowerCase()
    .replace(/[^a-z0-9_\u0900-\u097f]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);

  const numbers: string[] = [];
  const tokens: string[] = [];
  for (const w of rawWords) {
    if (w.startsWith("num_") || w.startsWith("pct_")) {
      numbers.push(w);
      continue;
    }
    const norm = normalizeSemanticToken(w);
    if (norm.length >= 2 && !SEMANTIC_FILLER_TOKENS.has(norm)) {
      if (/^\d+$/.test(norm)) {
        numbers.push(`n_${norm}`);
      } else {
        tokens.push(norm);
      }
    }
  }
  return {
    tokens: Array.from(new Set(tokens)),
    numbers: Array.from(new Set(numbers)),
  };
}

function stripExclusionBoilerplate(text: string): string {
  return text
    .replace(/\b(?:excluded|exclude|no|not|without|none|is|are|be|been|being|was|were|has|have|had|to|of|in|on|at|by|for|with|and|or|the|a|an|functionality|required|needed|verified|agreed|requirement|following|conflict|review|from|client|clarification|customer|user|users|accounts?)\b/gi, " ")
    .replace(/[—:.\-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasExclusionSemanticOverlap(candidate: string, existingList: string[]): boolean {
  if (hasSemanticOverlap(candidate, existingList)) return true;
  const candStripped = stripExclusionBoilerplate(candidate);
  if (!candStripped) return false;
  return hasSemanticOverlap(
    candStripped,
    existingList.map(stripExclusionBoilerplate).filter(Boolean)
  );
}

function hasSemanticOverlap(candidate: string, existingList: string[]): boolean {
  const candNorm = normalizeDedupeKey(candidate);
  if (!candNorm) return true;
  const candSem = extractSemanticTokens(candidate);

  for (const existing of existingList) {
    const exNorm = normalizeDedupeKey(existing);
    if (!exNorm) continue;
    if (
      candNorm === exNorm ||
      (Math.min(candNorm.length, exNorm.length) >= 10 &&
        (exNorm.includes(candNorm) || candNorm.includes(exNorm)))
    ) {
      return true;
    }

    const exSem = extractSemanticTokens(existing);
    const sharedNumbers = candSem.numbers.filter((n) => exSem.numbers.includes(n));
    const sharedTokens = candSem.tokens.filter((t) => exSem.tokens.includes(t));

    // Exact matching monetary/SLA metric or matching concrete numeric constraint + rare shared domain token
    if (
      sharedNumbers.some((n) => n.startsWith("num_") || n.startsWith("pct_")) &&
      (sharedTokens.length >= 1 || candSem.tokens.length === 0 || exSem.tokens.length === 0)
    ) {
      return true;
    }
    if (sharedNumbers.length >= 1 && sharedTokens.length >= 2) {
      return true;
    }

    const minSize = Math.min(candSem.tokens.length, exSem.tokens.length);
    if (
      minSize > 0 &&
      ((sharedTokens.length >= 2 && sharedTokens.length / minSize >= 0.68) ||
        (candSem.tokens.length === 1 &&
          exSem.tokens.length === 1 &&
          sharedTokens.length === 1))
    ) {
      return true;
    }
    if (candSem.tokens.includes("bilingual") && exSem.tokens.includes("bilingual") && sharedTokens.includes("hindi")) {
      return true;
    }
  }

  // Multi-topic composite phrases (e.g. "No login or online payment functionality is required.")
  // are covered if every semantic subject token already appears across existing entries.
  if (candSem.tokens.length >= 2) {
    const unionExistingTokens = new Set<string>();
    for (const existing of existingList) {
      for (const tok of extractSemanticTokens(existing).tokens) {
        unionExistingTokens.add(tok);
      }
    }
    if (candSem.tokens.every((tok) => unionExistingTokens.has(tok))) {
      return true;
    }
  }

  return false;
}

function mapSourceLabel(req: Requirement): ExportSourceLabel {
  const prov = req.provenanceType ?? "original_request";
  switch (prov) {
    case "clarification_answer":
      return "Approved Client Answer";
    case "client_message":
      return "Client Follow-Up";
    case "human_edit":
      return "Reviewed Decision";
    default:
      return "Original Request";
  }
}

interface DisputedContextIndex {
  reqIds: Set<string>;
  keywords: Set<string>;
  briefFields: Set<BriefFieldKey>;
  hasTimelineConflict: boolean;
  hasBudgetConflict: boolean;
  conflictSubjectsByReqId: Map<string, string>;
}

function buildDisputedContextIndex(
  requirements: Requirement[],
  contradictions: WorkspaceContradictionItem[]
): DisputedContextIndex {
  const reqIds = collectSafeDisputedRequirementIds(requirements, contradictions);
  const keywords = new Set<string>();
  const briefFields = new Set<BriefFieldKey>();
  const conflictSubjectsByReqId = new Map<string, string>();

  let hasTimelineConflict = false;
  let hasBudgetConflict = false;

  for (const conflict of contradictions) {
    if (conflict.resolutionStatus !== "open") continue;

    if (conflict.category === "timeline" || conflict.subtype === "deadline") {
      hasTimelineConflict = true;
      briefFields.add("timeline");
    }
    if (conflict.category === "budget" || conflict.subtype === "budget") {
      hasBudgetConflict = true;
    }
    if (conflict.category === "acceptance_criteria") {
      briefFields.add("acceptanceCriteria");
    }
    if (conflict.category === "content_ownership") {
      briefFields.add("contentOwnership");
    }

    const mappedTitle = conflict.title;
    if (conflict.affectedSourceRequirementId) {
      conflictSubjectsByReqId.set(
        conflict.affectedSourceRequirementId,
        mappedTitle
      );
    }
    if (conflict.affectedRequirementId) {
      conflictSubjectsByReqId.set(conflict.affectedRequirementId, mappedTitle);
    }

    const sources = [conflict.title];
    for (const chunk of sources) {
      for (const word of extractSignificantWords(chunk)) {
        keywords.add(word);
      }
    }
  }

  for (const req of requirements) {
    if (!reqIds.has(req.id)) continue;
    for (const word of extractSignificantWords(req.title)) {
      keywords.add(word);
    }
  }

  return {
    reqIds,
    keywords,
    briefFields,
    hasTimelineConflict,
    hasBudgetConflict,
    conflictSubjectsByReqId,
  };
}

function textTouchesDisputedScope(
  text: string,
  disputedReqs: Requirement[],
  disputedCtx: DisputedContextIndex
): string | null {
  if (disputedCtx.reqIds.size === 0 && disputedCtx.keywords.size === 0) {
    return null;
  }
  const textNorm = normalizeDedupeKey(text);
  const textWords = new Set(extractSignificantWords(text));

  for (const req of disputedReqs) {
    if (
      req.category === "pages" &&
      /\b(?:all\s+)?(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+pages?\b|\bcase\s+studies\b|\bour\s+team\b/i.test(
        text
      )
    ) {
      return (
        disputedCtx.conflictSubjectsByReqId.get(req.id) ?? req.title
      );
    }
    const reqTitleNorm = normalizeDedupeKey(req.title);
    if (reqTitleNorm.length >= 6 && textNorm.includes(reqTitleNorm)) {
      return (
        disputedCtx.conflictSubjectsByReqId.get(req.id) ?? req.title
      );
    }
    const reqTitleWords = extractSignificantWords(req.title);
    const reqWords =
      reqTitleWords.length > 0
        ? reqTitleWords
        : extractSignificantWords(req.evidenceQuote ?? "");
    const overlapCount = reqWords.filter((w) => textWords.has(w)).length;
    if (overlapCount >= 2 || (reqWords.length === 1 && overlapCount === 1)) {
      return (
        disputedCtx.conflictSubjectsByReqId.get(req.id) ?? req.title
      );
    }
  }
  return null;
}

type ConstraintBucket =
  | "exclusion"
  | "budget"
  | "technical"
  | "operational"
  | "design";

function classifyConstraintOrExclusionLine(line: string): ConstraintBucket {
  const lower = line.toLowerCase().trim();

  // Explicit exclusion phrasing always wins unless it is purely an accessibility/UI mandate
  if (
    /^(excluded|out of scope)\s*[—:-]/i.test(lower) ||
    /^exclude\b/i.test(lower) ||
    /\b(excluded|not included|out of scope|no native\b|no mobile\b|no payment|without online)\b/i.test(
      lower
    )
  ) {
    return "exclusion";
  }

  // Negative constraint starting with "no " (e.g. "no cryptocurrency", "no third-party logins")
  if (
    /^no\s+[a-z]/i.test(lower) &&
    !/\b(no delay|no downtime|no data loss|no extra cost)\b/i.test(lower)
  ) {
    return "exclusion";
  }

  // Budget caps / allocations are budget constraints, NOT exclusions
  if (
    /[₹$€£]\s*[\d,]+/.test(line) ||
    /\b(budget|budget cap|max budget|maximum budget|cost ceiling|inr|usd|rupees)\b/i.test(
      lower
    )
  ) {
    return "budget";
  }

  // UI / language / accessibility / branding mandates belong in design/technical, never exclusions
  if (
    /\b(ui required|bilingual|multilingual|hindi|marathi|english|language|wcag|accessibility|responsive|theme|palette|typography|brand)\b/i.test(
      lower
    )
  ) {
    return "design";
  }

  // Operational SLAs, support windows, or staffing constraints
  if (
    /\b(sla|uptime|support hours|compliance|audit|retention|staff|approval window)\b/i.test(
      lower
    )
  ) {
    return "operational";
  }

  return "technical";
}

function truncateTitle(title: string, maxLen = 52): string {
  if (title.length <= maxLen) return title;
  return `${title.slice(0, maxLen - 3).trimEnd()}...`;
}

function formatIsoDateOrNull(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const formatted = formatUtcDateLabel(iso);
  return formatted && formatted !== iso ? formatted : iso.slice(0, 10);
}

function resolveSourceAttribution(
  req: Requirement,
  resolvedConflict?: WorkspaceContradictionItem
): {
  sourceLabel: ExportSourceLabel;
  sourceDetailLabel: ExportSourceDetailLabel;
  explanation: string;
} {
  const prov = req.provenanceType ?? "original_request";
  const rawExp = sanitizeExportText(req.explanation, {
    preserveNewlines: false,
  });
  const claimsOriginalRequest =
    /\b(source request|original request|initial request|explicitly stated and verified in source)\b/i.test(
      rawExp
    );

  if (resolvedConflict && prov === "human_edit") {
    const act = resolvedConflict.resolutionAction
      ? ACTION_LABELS[resolvedConflict.resolutionAction]
      : "Team Conflict Decision";
    const resolvedRationale =
      rawExp && !claimsOriginalRequest
        ? rawExp
        : `Confirmed via human conflict resolution (${act}).`;
    return {
      sourceLabel: mapSourceLabel(req),
      sourceDetailLabel: "Human-Resolved Conflict",
      explanation: resolvedRationale,
    };
  }

  switch (prov) {
    case "clarification_answer":
      return {
        sourceLabel: "Approved Client Answer",
        sourceDetailLabel: "Approved Client Response",
        explanation:
          rawExp && !claimsOriginalRequest
            ? rawExp
            : "Verified from approved client clarification response and approved into project scope.",
      };
    case "client_message":
      return {
        sourceLabel: "Client Follow-Up",
        sourceDetailLabel: "Follow-Up Client Message",
        explanation:
          rawExp && !claimsOriginalRequest
            ? rawExp
            : "Verified from follow-up client message in the project thread.",
      };
    case "human_edit":
      return {
        sourceLabel: "Reviewed Decision",
        sourceDetailLabel: "Team-Edited Requirement",
        explanation:
          rawExp && !claimsOriginalRequest
            ? rawExp
            : "Confirmed and updated by the project team during scope review.",
      };
    default:
      return {
        sourceLabel: "Original Request",
        sourceDetailLabel: "Original Client Request",
        explanation:
          rawExp ||
          (req.status === "missing"
            ? "Required decision omitted from client request."
            : req.status === "unclear"
              ? "Mentioned in original client request but lacks measurable bounds."
              : "Explicitly stated and verified in original client request."),
      };
  }
}

function toExportReqEntry(
  req: Requirement,
  serial: number,
  effectiveStatus: ExportRequirementEntry["status"],
  resolvedConflict?: WorkspaceContradictionItem
): ExportRequirementEntry {
  const prov = req.provenanceType ?? "original_request";
  const attribution = resolveSourceAttribution(req, resolvedConflict);
  return {
    serial,
    title: sanitizeExportText(req.title, { preserveNewlines: false }),
    description: sanitizeExportText(req.description, { preserveNewlines: false }),
    category: req.category,
    categoryLabel: CATEGORY_LABELS[req.category] ?? req.category,
    status: effectiveStatus,
    verificationStatus: req.verificationStatus,
    sourceLabel: attribution.sourceLabel,
    sourceDetailLabel: attribution.sourceDetailLabel,
    explanation: attribution.explanation,
    isManuallyEdited: prov === "human_edit",
    provenanceType: prov,
  };
}

function buildResponsibilitiesRows(params: {
  requirements: Requirement[];
  disputedIds: Set<string>;
  briefResponsibilities: string;
  briefContentOwnership: string;
  editedFields: Set<BriefFieldKey>;
  discrepancyWarnings: string[];
}): ExportResponsibilityRow[] {
  const {
    requirements,
    disputedIds,
    briefResponsibilities,
    briefContentOwnership,
    editedFields,
    discrepancyWarnings,
  } = params;

  const rows: ExportResponsibilityRow[] = [];
  const ownerEdited = editedFields.has("contentOwnership");
  const respEdited = editedFields.has("responsibilities");

  const ownershipReqs = requirements.filter(
    (r) => r.category === "content_ownership" && !disputedIds.has(r.id)
  );
  const responsibilityReqs = requirements.filter(
    (r) => r.category === "responsibilities" && !disputedIds.has(r.id)
  );

  // Content ownership truthfulness rule:
  // If any content_ownership requirement is still missing/unclear and team did not manually edit the field,
  // NEVER label Content Ownership as "Confirmed".
  const hasUnresolvedOwnership = ownershipReqs.some(
    (r) => r.status === "missing" || r.status === "unclear"
  );
  const confirmedOwnership = ownershipReqs.filter(
    (r) => r.status === "confirmed"
  );
  const cleanBriefOwner = sanitizeExportText(briefContentOwnership, {
    preserveNewlines: false,
  });

  if (ownerEdited) {
    rows.push({
      responsibility: "Content, Copy, Images & Brand Assets",
      assignedTo: cleanBriefOwner || "To be confirmed",
      status: isPlaceholderText(cleanBriefOwner)
        ? "To Be Confirmed"
        : "Edited by Team",
    });
    if (hasUnresolvedOwnership && !isPlaceholderText(cleanBriefOwner)) {
      discrepancyWarnings.push(
        "Edited Content Ownership brief wording is preserved, while content ownership requirement(s) remain unclear or missing."
      );
    }
  } else if (hasUnresolvedOwnership) {
    const missingItem = ownershipReqs.find((r) => r.status !== "confirmed");
    rows.push({
      responsibility: "Content, Copy, Images & Brand Assets",
      assignedTo: missingItem
        ? `To be confirmed — ${sanitizeExportText(missingItem.title, {
            preserveNewlines: false,
          })}`
        : "To be confirmed",
      status: "To Be Confirmed",
    });
  } else if (confirmedOwnership.length > 0) {
    const text =
      !isPlaceholderText(cleanBriefOwner)
        ? cleanBriefOwner
        : confirmedOwnership
            .map((r) =>
              sanitizeExportText(r.description || r.title, {
                preserveNewlines: false,
              })
            )
            .join("; ");
    rows.push({
      responsibility: "Content, Copy, Images & Brand Assets",
      assignedTo: text || "To be confirmed",
      status: "Confirmed",
    });
  } else {
    rows.push({
      responsibility: "Content, Copy, Images & Brand Assets",
      assignedTo: !isPlaceholderText(cleanBriefOwner)
        ? `${cleanBriefOwner} (Not explicitly stated in client request)`
        : "To be confirmed",
      status: "To Be Confirmed",
    });
  }

  // Delivery & maintenance responsibilities truthfulness rule
  const hasUnresolvedResp = responsibilityReqs.some(
    (r) => r.status === "missing" || r.status === "unclear"
  );
  const confirmedResp = responsibilityReqs.filter(
    (r) => r.status === "confirmed"
  );
  const cleanBriefResp = sanitizeExportText(briefResponsibilities, {
    preserveNewlines: false,
  });

  if (respEdited) {
    rows.push({
      responsibility: "Delivery, Hosting & Maintenance Ownership",
      assignedTo: cleanBriefResp || "To be confirmed",
      status: isPlaceholderText(cleanBriefResp)
        ? "To Be Confirmed"
        : "Edited by Team",
    });
  } else if (hasUnresolvedResp) {
    const missingResp = responsibilityReqs.find((r) => r.status !== "confirmed");
    rows.push({
      responsibility: "Delivery, Hosting & Maintenance Ownership",
      assignedTo: missingResp
        ? `To be confirmed — ${sanitizeExportText(missingResp.title, {
            preserveNewlines: false,
          })}`
        : "To be confirmed",
      status: "To Be Confirmed",
    });
  } else if (confirmedResp.length > 0) {
    const text =
      !isPlaceholderText(cleanBriefResp)
        ? cleanBriefResp
        : confirmedResp
            .map((r) =>
              sanitizeExportText(r.description || r.title, {
                preserveNewlines: false,
              })
            )
            .join("; ");
    rows.push({
      responsibility: "Delivery, Hosting & Maintenance Ownership",
      assignedTo: text || "To be confirmed",
      status: "Confirmed",
    });
  } else {
    rows.push({
      responsibility: "Delivery, Hosting & Maintenance Ownership",
      assignedTo: !isPlaceholderText(cleanBriefResp)
        ? `${cleanBriefResp} (Default working assumption — confirm before contract)`
        : "To be confirmed",
      status: "To Be Confirmed",
    });
  }

  return rows;
}

function buildTimelineBudgetSummary(params: {
  requirements: Requirement[];
  disputedCtx: DisputedContextIndex;
  briefTimeline: string;
  timelineEdited: boolean;
  budgetConstraintLines: string[];
  discrepancyWarnings: string[];
}): ExportTimelineBudgetSummary {
  const {
    requirements,
    disputedCtx,
    briefTimeline,
    timelineEdited,
    budgetConstraintLines,
    discrepancyWarnings,
  } = params;

  const openTimelineReq = requirements.find(
    (r) =>
      r.category === "timeline" &&
      r.status !== "confirmed" &&
      !disputedCtx.reqIds.has(r.id)
  );
  const confirmedTimelineReq = requirements.find(
    (r) =>
      r.category === "timeline" &&
      r.status === "confirmed" &&
      !disputedCtx.reqIds.has(r.id)
  );

  let timeline = sanitizeExportText(briefTimeline, { preserveNewlines: false });
  let timelineConfirmed = false;

  if (disputedCtx.hasTimelineConflict) {
    if (timelineEdited && timeline) {
      discrepancyWarnings.push(
        `Edited Timeline ("${timeline}") is preserved, while an open timeline contradiction remains unresolved.`
      );
    } else {
      timeline = "Pending conflict resolution";
    }
  } else if (timelineEdited && !isPlaceholderText(timeline)) {
    timelineConfirmed = !openTimelineReq;
  } else if (confirmedTimelineReq && !openTimelineReq) {
    timeline = !isPlaceholderText(timeline)
      ? timeline
      : sanitizeExportText(
          confirmedTimelineReq.description || confirmedTimelineReq.title,
          { preserveNewlines: false }
        );
    timelineConfirmed = true;
  } else if (openTimelineReq) {
    timeline =
      timeline && !isPlaceholderText(timeline)
        ? timeline
        : sanitizeExportText(
            openTimelineReq.description || openTimelineReq.title,
            { preserveNewlines: false }
          ) || "To be confirmed";
    timelineConfirmed = false;
  } else if (isPlaceholderText(timeline)) {
    timeline = "To be confirmed";
    timelineConfirmed = false;
  } else {
    timelineConfirmed = true;
  }

  let budget = "To be confirmed";
  let budgetConfirmed = false;

  if (disputedCtx.hasBudgetConflict) {
    budget = "Pending conflict resolution";
    budgetConfirmed = false;
  } else {
    const confirmedBudgetReq = requirements.find(
      (r) =>
        r.category === "budget" &&
        r.status === "confirmed" &&
        !disputedCtx.reqIds.has(r.id)
    );
    const openBudgetReq = requirements.find(
      (r) =>
        r.category === "budget" &&
        r.status !== "confirmed" &&
        !disputedCtx.reqIds.has(r.id)
    );

    if (confirmedBudgetReq && !openBudgetReq) {
      budget = sanitizeExportText(
        confirmedBudgetReq.description || confirmedBudgetReq.title,
        { preserveNewlines: false }
      );
      budgetConfirmed = true;
    } else if (budgetConstraintLines.length > 0 && !openBudgetReq) {
      budget = budgetConstraintLines[0];
      budgetConfirmed = true;
    } else if (openBudgetReq) {
      budget = sanitizeExportText(
        openBudgetReq.description || openBudgetReq.title,
        { preserveNewlines: false }
      );
      budgetConfirmed = false;
    }
  }

  const scheduleConstraints: string[] = [];
  const seenSchedule = new Set<string>();
  for (const req of requirements) {
    if (
      req.category === "timeline" &&
      req.status !== "confirmed" &&
      !disputedCtx.reqIds.has(req.id)
    ) {
      const text = sanitizeExportText(`${req.title}: ${req.description}`, {
        preserveNewlines: false,
      });
      const key = normalizeDedupeKey(text);
      if (!seenSchedule.has(key)) {
        seenSchedule.add(key);
        scheduleConstraints.push(text);
      }
    }
  }

  return {
    timeline: timeline || "To be confirmed",
    timelineConfirmed,
    timelineEdited,
    timelineHasConflict: disputedCtx.hasTimelineConflict,
    budget,
    budgetConfirmed,
    budgetHasConflict: disputedCtx.hasBudgetConflict,
    budgetConstraints: budgetConstraintLines,
    scheduleConstraints,
  };
}

function detectBriefDiscrepancies(
  briefFunctional: string[],
  briefConfirmedScope: string[],
  exclusions: string[],
  openConflicts: WorkspaceContradictionItem[]
): string[] {
  const warnings: string[] = [];
  const exclusionKeywords = exclusions
    .map((e) => e.toLowerCase())
    .flatMap((e) =>
      ["payment", "stripe", "paypal", "checkout", "mobile app", "ios", "android"].filter(
        (kw) => e.includes(kw)
      )
    );

  const briefTextLower = [...briefFunctional, ...briefConfirmedScope]
    .join(" ")
    .toLowerCase();

  for (const kw of new Set(exclusionKeywords)) {
    if (
      briefTextLower.includes(kw) &&
      !briefTextLower.includes(`no ${kw}`) &&
      !briefTextLower.includes(`excluding ${kw}`) &&
      !briefTextLower.includes("conflict")
    ) {
      warnings.push(
        `Edited brief wording references "${kw}", which appears in Explicit Exclusions or conflicting statements. Verify the Project Brief wording before final sign-off.`
      );
    }
  }

  if (openConflicts.length > 0) {
    warnings.push(
      `${openConflicts.length} open scope conflict(s) remain under review; conflicting items are separated from agreed scope until resolved.`
    );
  }

  return warnings;
}

export function buildExportDocument(
  snapshot: ExportSourceSnapshot
): ExportDocument {
  const projectTitle =
    sanitizeExportText(snapshot.projectTitle, { preserveNewlines: false }) ||
    "Untitled Project";
  const exportDateIso =
    snapshot.exportedAtIso && !Number.isNaN(Date.parse(snapshot.exportedAtIso))
      ? new Date(snapshot.exportedAtIso).toISOString()
      : new Date().toISOString();
  const exportDateDisplay = formatUtcDateLabel(exportDateIso);

  const contradictions = snapshot.contradictions ?? [];
  const approvedClarifications = snapshot.approvedClarifications ?? [];
  const editedSet = new Set<BriefFieldKey>(snapshot.editedBriefFields);

  // 1. Authoritative cross-surface reconciliation + strip stale placeholders cleanly
  const reconciled = reconcileProjectState({
    projectTitle,
    requirements: snapshot.requirements,
    brief: snapshot.brief,
    editedBriefFields: snapshot.editedBriefFields,
    questions: snapshot.questions,
    contradictions,
    approvedClarifications,
  });

  const disputedCtx = buildDisputedContextIndex(
    reconciled.requirements,
    contradictions
  );

  const synced = {
    brief: reconciled.brief,
    filteredQuestions: reconciled.filteredQuestions,
    manualConflictWarnings: reconciled.warnings,
  };
  const effectiveReqs = reconciled.requirements;

  const discrepancyWarnings: string[] = [...synced.manualConflictWarnings];

  // 2. Partition requirements into Disputed vs Confirmed / Unclear / Missing (and dedupe titles cleanly)
  const confirmedRequirements: ExportRequirementEntry[] = [];
  const unclearRequirements: ExportRequirementEntry[] = [];
  const missingRequirements: ExportRequirementEntry[] = [];
  const disputedRequirements: ExportRequirementEntry[] = [];
  const disputedReqRaw: Requirement[] = [];

  const resolvedConflictByReqId = new Map<string, WorkspaceContradictionItem>();
  for (const c of contradictions) {
    if (c.resolutionStatus !== "resolved") continue;
    if (c.affectedSourceRequirementId) {
      resolvedConflictByReqId.set(c.affectedSourceRequirementId, c);
    }
    if (c.affectedRequirementId) {
      resolvedConflictByReqId.set(c.affectedRequirementId, c);
    }
  }

  for (const req of effectiveReqs) {
    const resolvedConflict = resolvedConflictByReqId.get(req.id);
    if (disputedCtx.reqIds.has(req.id)) {
      disputedReqRaw.push(req);
      disputedRequirements.push(
        toExportReqEntry(req, disputedRequirements.length + 1, "disputed", resolvedConflict)
      );
      continue;
    }

    if (req.status === "confirmed") {
      confirmedRequirements.push(
        toExportReqEntry(req, confirmedRequirements.length + 1, "confirmed", resolvedConflict)
      );
    } else if (req.status === "unclear") {
      unclearRequirements.push(
        toExportReqEntry(req, unclearRequirements.length + 1, "unclear", resolvedConflict)
      );
    } else {
      missingRequirements.push(
        toExportReqEntry(req, missingRequirements.length + 1, "missing", resolvedConflict)
      );
    }
  }

  // 3. Semantic Separation: Explicit Exclusions vs Budget Constraints vs Tech/Design/Operational Constraints
  const exclusionsSet = new Set<string>();
  const explicitExclusions: string[] = [];
  const budgetConstraintLines: string[] = [];
  const budgetSeen = new Set<string>();
  const technicalConstraints: string[] = [];
  const techSeen = new Set<string>();
  const operationalConstraints: string[] = [];
  const opSeen = new Set<string>();
  const designAndTechnicalRequirements: string[] = [];
  const designSeen = new Set<string>();
  const disputedBriefNotes: string[] = [];
  const disputedBriefNoteSeen = new Set<string>();

  const addDisputedNote = (note: string) => {
    const key = normalizeDedupeKey(note);
    if (!key || disputedBriefNoteSeen.has(key)) return;
    disputedBriefNoteSeen.add(key);
    disputedBriefNotes.push(note);
  };

  for (const req of effectiveReqs) {
    if (disputedCtx.reqIds.has(req.id)) continue;
    if (req.category === "exclusions" && req.status === "confirmed") {
      const desc = sanitizeExportText(req.description, { preserveNewlines: false });
      const title = sanitizeExportText(req.title, { preserveNewlines: false });
      const text =
        title && desc && !normalizeDedupeKey(desc).includes(normalizeDedupeKey(title))
          ? `${title}: ${desc}`
          : desc || title;
      const norm = normalizeDedupeKey(text);
      if (
        text &&
        !exclusionsSet.has(norm) &&
        !hasExclusionSemanticOverlap(text, explicitExclusions)
      ) {
        exclusionsSet.add(norm);
        explicitExclusions.push(text);
      }
    } else if (req.category === "budget" && req.status === "confirmed") {
      const text = sanitizeExportText(
        formatDistinctRequirementLine(req.title, req.description),
        { preserveNewlines: false }
      );
      const norm = normalizeDedupeKey(text);
      if (!budgetSeen.has(norm) && !hasSemanticOverlap(text, budgetConstraintLines)) {
        budgetSeen.add(norm);
        budgetConstraintLines.push(text);
      }
    } else if (req.category === "constraints" && req.status === "confirmed") {
      const text = sanitizeExportText(
        formatDistinctRequirementLine(req.title, req.description),
        { preserveNewlines: false }
      );
      const bucket = classifyConstraintOrExclusionLine(text);
      const norm = normalizeDedupeKey(text);
      if (bucket === "budget") {
        if (!budgetSeen.has(norm) && !hasSemanticOverlap(text, budgetConstraintLines)) {
          budgetSeen.add(norm);
          budgetConstraintLines.push(text);
        }
      } else if (bucket === "design") {
        if (!designSeen.has(norm) && !hasSemanticOverlap(text, designAndTechnicalRequirements)) {
          designSeen.add(norm);
          designAndTechnicalRequirements.push(text);
        }
      } else if (bucket === "operational") {
        if (!opSeen.has(norm) && !hasSemanticOverlap(text, operationalConstraints)) {
          opSeen.add(norm);
          operationalConstraints.push(text);
        }
      } else if (!techSeen.has(norm) && !hasSemanticOverlap(text, technicalConstraints)) {
        techSeen.add(norm);
        technicalConstraints.push(text);
      }
    } else if (req.category === "design" && req.status === "confirmed") {
      const text = sanitizeExportText(`${req.title}: ${req.description}`, {
        preserveNewlines: false,
      });
      const norm = normalizeDedupeKey(text);
      if (!designSeen.has(norm) && !hasSemanticOverlap(text, designAndTechnicalRequirements)) {
        designSeen.add(norm);
        designAndTechnicalRequirements.push(text);
      }
    }
  }

  // Move any design items collected from constraints or brief into a combined list,
  // prioritizing longer, more detailed statements so concise duplicates drop cleanly.
  const pendingDesignBriefItems: string[] = [];

  for (const item of synced.brief.constraintsAndExclusions) {
    const clean = sanitizeExportText(item, { preserveNewlines: false });
    if (isPlaceholderText(clean)) continue;

    const conflictMatch = textTouchesDisputedScope(
      clean,
      disputedReqRaw,
      disputedCtx
    );
    if (conflictMatch) {
      if (editedSet.has("constraintsAndExclusions")) {
        discrepancyWarnings.push(
          `Edited constraint/exclusion "${clean}" overlaps open conflict "${conflictMatch}" — verify before approval.`
        );
      } else {
        addDisputedNote(
          `Constraint withheld pending conflict resolution ("${conflictMatch}"): ${clean}`
        );
        continue;
      }
    }

    const bucket = classifyConstraintOrExclusionLine(clean);
    const norm = normalizeDedupeKey(clean);
    if (bucket === "exclusion") {
      if (
        !exclusionsSet.has(norm) &&
        !hasExclusionSemanticOverlap(clean, explicitExclusions)
      ) {
        exclusionsSet.add(norm);
        explicitExclusions.push(clean);
      }
    } else if (bucket === "budget") {
      if (!budgetSeen.has(norm) && !hasSemanticOverlap(clean, budgetConstraintLines)) {
        budgetSeen.add(norm);
        budgetConstraintLines.push(clean);
      }
    } else if (bucket === "design") {
      pendingDesignBriefItems.push(clean);
    } else if (bucket === "operational") {
      if (!opSeen.has(norm) && !hasSemanticOverlap(clean, operationalConstraints)) {
        opSeen.add(norm);
        operationalConstraints.push(clean);
      }
    } else if (!techSeen.has(norm) && !hasSemanticOverlap(clean, technicalConstraints)) {
      techSeen.add(norm);
      technicalConstraints.push(clean);
    }
  }

  for (const item of synced.brief.designRequirements) {
    const clean = sanitizeExportText(item, { preserveNewlines: false });
    if (isPlaceholderText(clean)) continue;
    const conflictMatch = textTouchesDisputedScope(
      clean,
      disputedReqRaw,
      disputedCtx
    );
    if (conflictMatch && !editedSet.has("designRequirements")) {
      addDisputedNote(
        `Design note withheld pending conflict resolution ("${conflictMatch}"): ${clean}`
      );
      continue;
    }
    pendingDesignBriefItems.push(clean);
  }

  pendingDesignBriefItems.sort((a, b) => b.length - a.length);
  for (const clean of pendingDesignBriefItems) {
    const norm = normalizeDedupeKey(clean);
    if (
      !designSeen.has(norm) &&
      !hasSemanticOverlap(clean, designAndTechnicalRequirements)
    ) {
      designSeen.add(norm);
      designAndTechnicalRequirements.push(clean);
    }
  }

  // 4. Functional Requirements — STRICTLY exclude disputed items unless team manually edited
  const functionalRequirements: string[] = [];
  const funcSeen = new Set<string>();
  const addFunctionalUnique = (rawLine: string) => {
    const label = sanitizeExportText(
      rawLine.replace(/\s*All other unrelated approved requirements remain unchanged\.?/gi, ""),
      { preserveNewlines: false }
    );
    if (!label || isPlaceholderText(label)) return;
    const norm = normalizeDedupeKey(label);
    if (
      norm &&
      !funcSeen.has(norm) &&
      !exclusionsSet.has(norm) &&
      !hasSemanticOverlap(label, [...functionalRequirements, ...explicitExclusions])
    ) {
      funcSeen.add(norm);
      functionalRequirements.push(label);
    }
  };
  for (const req of confirmedRequirements) {
    if (
      req.category === "features" ||
      req.category === "project_type"
    ) {
      addFunctionalUnique(
        formatDistinctRequirementLine(req.title, req.description)
      );
    } else if (req.category === "scope" || req.category === "pages") {
      for (const clause of extractFunctionalClausesFromScopeText(
        `${req.title}. ${req.description}`
      )) {
        addFunctionalUnique(clause);
      }
      if (!/\b(?:remove|drop)\s+[^.]+\s+pages\b/i.test(`${req.title} ${req.description}`)) {
        addFunctionalUnique(
          formatDistinctRequirementLine(req.title, req.description)
        );
      } else {
        const cleanedPageTitle = req.title
          .replace(/\s*All other unrelated approved requirements remain unchanged\.?/gi, "")
          .trim();
        addFunctionalUnique(cleanedPageTitle);
      }
    }
  }

  for (const line of synced.brief.functionalRequirements) {
    const clean = sanitizeExportText(line, { preserveNewlines: false });
    if (isPlaceholderText(clean)) continue;
    const conflictMatch = textTouchesDisputedScope(
      clean,
      disputedReqRaw,
      disputedCtx
    );
    if (conflictMatch) {
      if (editedSet.has("functionalRequirements")) {
        discrepancyWarnings.push(
          `Edited functional requirement "${clean}" conflicts with open dispute "${conflictMatch}".`
        );
      } else {
        addDisputedNote(
          `Functional item withheld from agreed scope pending conflict "${conflictMatch}": ${clean}`
        );
        continue;
      }
    }
    addFunctionalUnique(clean);
  }

  // 5. Timeline & Budget + Responsibilities
  const timelineAndBudget = buildTimelineBudgetSummary({
    requirements: snapshot.requirements,
    disputedCtx,
    briefTimeline: synced.brief.timeline,
    timelineEdited: editedSet.has("timeline"),
    budgetConstraintLines,
    discrepancyWarnings,
  });

  const responsibilitiesRows = buildResponsibilitiesRows({
    requirements: snapshot.requirements,
    disputedIds: disputedCtx.reqIds,
    briefResponsibilities: synced.brief.responsibilities,
    briefContentOwnership: synced.brief.contentOwnership,
    editedFields: editedSet,
    discrepancyWarnings,
  });

  // 6. Separate Active Deliverables from Disputed Deliverables (never show disputed as approved!)
  const reqById = new Map(snapshot.requirements.map((r) => [r.id, r]));
  const deliverables: ExportDeliverableEntry[] = [];
  const disputedDeliverables: ExportDeliverableEntry[] = [];
  const consolidatedExportDelivs = normalizeAndConsolidateDeliverables(
    snapshot.deliverables,
    snapshot.requirements
  );

  for (const d of consolidatedExportDelivs) {
    const linked = reqById.get(d.requirementId);
    if (
      d.source === "ai" &&
      linked &&
      (linked.category === "exclusions" ||
        linked.verificationStatus === "rejected")
    ) {
      continue;
    }

    const cleanTitle = sanitizeExportText(d.title, { preserveNewlines: false });
    const titleConflict =
      !linked || d.source === "manual"
        ? textTouchesDisputedScope(cleanTitle, disputedReqRaw, disputedCtx)
        : null;
    const awaitingConflict = Boolean(
      (linked && disputedCtx.reqIds.has(linked.id)) ||
        disputedCtx.conflictSubjectsByReqId.has(d.requirementId) ||
        titleConflict
    );

    const sourceLabel: ExportSourceLabel =
      d.source === "manual"
        ? "Manual Addition"
        : linked
          ? mapSourceLabel(linked)
          : "Original Request";

    if (awaitingConflict) {
      disputedDeliverables.push({
        serial: disputedDeliverables.length + 1,
        title: cleanTitle,
        isCompleted: false,
        sourceLabel,
        isEdited: Boolean(d.isEdited),
        awaitingConflictReview: true,
      });
    } else {
      deliverables.push({
        serial: deliverables.length + 1,
        title: cleanTitle,
        isCompleted: Boolean(d.isCompleted),
        sourceLabel,
        isEdited: Boolean(d.isEdited),
        awaitingConflictReview: false,
      });
    }
  }

  // 7. Acceptance Criteria — check open conflict contamination
  const rawAcceptance = sanitizeExportText(synced.brief.acceptanceCriteria, {
    preserveNewlines: false,
  });
  const acceptanceEdited = editedSet.has("acceptanceCriteria");
  const openAcceptanceReq = snapshot.requirements.find(
    (r) =>
      r.category === "acceptance_criteria" &&
      r.status !== "confirmed" &&
      !disputedCtx.reqIds.has(r.id)
  );
  const confirmedAcceptanceReq = confirmedRequirements.find(
    (r) => r.category === "acceptance_criteria"
  );
  const acceptanceConflict = textTouchesDisputedScope(
    rawAcceptance,
    disputedReqRaw,
    disputedCtx
  );

  let effectiveAcceptance: string;
  let acceptanceCriteriaConfirmed: boolean;

  if (acceptanceConflict && !acceptanceEdited) {
    const isPageConflictOnly =
      /\bpages?\b|\bnumerical/i.test(acceptanceConflict) ||
      (disputedReqRaw.some((r) => r.category === "pages") &&
        !disputedReqRaw.some((r) => r.category === "acceptance_criteria"));
    const accSentences = rawAcceptance
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const pageDependentPattern =
      /\b(?:all\s+)?(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+pages?\b|\bcase\s+studies\b|\bour\s+team\b|\bpage\s+count\b/i;
    const independentSentences = accSentences.filter(
      (s) => !pageDependentPattern.test(s)
    );
    const pageDependentSentences = accSentences.filter((s) =>
      pageDependentPattern.test(s)
    );

    if (
      isPageConflictOnly &&
      independentSentences.length > 0 &&
      pageDependentSentences.length > 0
    ) {
      effectiveAcceptance = `${independentSentences.join(" ")} [Pending resolution of "${acceptanceConflict}": "${pageDependentSentences.join(" ")}"]`;
      acceptanceCriteriaConfirmed = false;
      addDisputedNote(
        `Page-count-dependent acceptance clause pending "${acceptanceConflict}": ${pageDependentSentences.join(" ")}`
      );
    } else {
      effectiveAcceptance = `Pending conflict resolution — acceptance criteria cannot lock while "${acceptanceConflict}" remains open.`;
      acceptanceCriteriaConfirmed = false;
      addDisputedNote(
        `Acceptance criteria referencing "${acceptanceConflict}" withheld pending conflict review.`
      );
    }
  } else if (acceptanceConflict && acceptanceEdited) {
    effectiveAcceptance = rawAcceptance;
    acceptanceCriteriaConfirmed = false;
    discrepancyWarnings.push(
      `Edited Acceptance Criteria references "${acceptanceConflict}", which has an active open conflict.`
    );
  } else if (!isPlaceholderText(rawAcceptance) && !openAcceptanceReq) {
    effectiveAcceptance = rawAcceptance;
    acceptanceCriteriaConfirmed = true;
  } else if (confirmedAcceptanceReq && !openAcceptanceReq) {
    effectiveAcceptance = confirmedAcceptanceReq.description;
    acceptanceCriteriaConfirmed = true;
  } else {
    effectiveAcceptance =
      "To be confirmed — acceptance criteria require explicit sign-off rules before development.";
    acceptanceCriteriaConfirmed = false;
  }

  // 8. Overview & Objective — check open conflict contamination on overview/objective unless manually edited
  let overviewText =
    sanitizeExportText(synced.brief.projectOverview, {
      preserveNewlines: true,
    }) ||
    sanitizeExportText(snapshot.projectSummary, { preserveNewlines: true });
  const overviewEdited = editedSet.has("projectOverview");
  if (disputedRequirements.length > 0 && !overviewEdited) {
    overviewText = `${overviewText}\nNote: ${disputedRequirements.length} conflicted requirement area(s) are currently excluded from agreed scope pending resolution.`;
  }

  let objectiveText =
    sanitizeExportText(synced.brief.objective, { preserveNewlines: true }) ||
    "To be confirmed";
  const objectiveEdited = editedSet.has("objective");
  const objConflict = textTouchesDisputedScope(
    objectiveText,
    disputedReqRaw,
    disputedCtx
  );
  if (objConflict && !objectiveEdited) {
    objectiveText = `${objectiveText} (Scope around "${objConflict}" pending conflict review.)`;
  }

  // 9. Approved Client Answers & Client Questions (filtered via clarification-sync!)
  const approvedClientDecisions: ExportApprovedDecisionEntry[] = [];
  for (const item of approvedClarifications) {
    const qText = sanitizeExportText(item.questionText, {
      preserveNewlines: false,
    });
    const aText = sanitizeExportText(item.answerText, {
      preserveNewlines: false,
    });
    if (!qText || !aText) continue;
    approvedClientDecisions.push({
      questionText: qText,
      answerText: aText,
      approvedAtDisplay: formatIsoDateOrNull(item.approvedAt),
    });
  }

  const sortedQuestions = [...synced.filteredQuestions].sort(
    (a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
  );
  const clientQuestions: ExportQuestionEntry[] = [];
  const questionSeen = new Set<string>();
  const questionCoveredReqIds = new Set<string>();
  for (const q of sortedQuestions) {
    const qClean = sanitizeExportText(q.question, { preserveNewlines: false });
    if (!qClean) continue;
    const qNorm = normalizeDedupeKey(qClean);
    if (questionSeen.has(qNorm)) continue;
    questionSeen.add(qNorm);
    if (q.requirementId && q.requirementId !== "manual") {
      questionCoveredReqIds.add(q.requirementId);
    }
    clientQuestions.push({
      priority: q.priority,
      priorityLabel: PRIORITY_DISPLAY[q.priority],
      question: qClean,
      reason:
        sanitizeExportText(q.reason, { preserveNewlines: false }) ||
        "Clarifies open project decision.",
      sourceLabel:
        q.source === "manual"
          ? "Manual Addition"
          : q.isEdited
            ? "Edited by Team"
            : "AI Clarification",
    });
  }

  // 10. Pending Scope Decisions (include only extra brief/unpaired open decisions to avoid
  //     duplicating items already detailed in Missing/Unclear tables & Client Questions)
  const openDecisions: ExportOpenDecisionRow[] = [];
  const openDecisionSeen = new Set<string>();
  for (const r of [...disputedRequirements, ...missingRequirements, ...unclearRequirements]) {
    openDecisionSeen.add(normalizeDedupeKey(r.title));
  }
  for (const q of clientQuestions) {
    for (const w of extractSignificantWords(q.question)) {
      openDecisionSeen.add(w);
    }
  }
  for (const req of effectiveReqs) {
    if (
      req.status !== "confirmed" &&
      !disputedCtx.reqIds.has(req.id) &&
      !questionCoveredReqIds.has(req.id)
    ) {
      const inferredPriority = inferQuestionPriority(req);
      openDecisions.push({
        priority: PRIORITY_DISPLAY[inferredPriority],
        decisionRequired: sanitizeExportText(req.title, {
          preserveNewlines: false,
        }),
        whyItMatters:
          sanitizeExportText(req.explanation || req.description, {
            preserveNewlines: false,
          }) || "Requires confirmation before build.",
        categoryLabel: CATEGORY_LABELS[req.category] ?? req.category,
      });
    }
  }
  for (const item of synced.brief.openDecisions) {
    const cleanRaw = sanitizeExportText(item, { preserveNewlines: false });
    if (isPlaceholderText(cleanRaw)) continue;
    const stripped = cleanRaw.replace(/^\[(?:MISSING|UNCLEAR|DISPUTED|OPEN)\]\s*/i, "").trim();
    if (!stripped) continue;
    const subjectPart = stripped.split(":")[0]?.trim() ?? stripped;
    const norm = normalizeDedupeKey(stripped);
    const subjectNorm = normalizeDedupeKey(subjectPart);
    const sigWords = extractSignificantWords(stripped);
    const alreadyCovered =
      openDecisionSeen.has(norm) ||
      (subjectNorm.length > 0 && openDecisionSeen.has(subjectNorm)) ||
      (sigWords.length > 0 &&
        sigWords.filter((w) => openDecisionSeen.has(w)).length >=
          Math.min(2, sigWords.length));
    if (!alreadyCovered) {
      openDecisionSeen.add(norm);
      if (subjectNorm) openDecisionSeen.add(subjectNorm);
      const isHighKeyword =
        /\b(business goal|objective|project type|page|pages|scope|feature|timeline|launch date|acceptance criteria|definition of done)\b/i.test(
          stripped
        );
      openDecisions.push({
        priority: isHighKeyword ? "High" : "Medium",
        decisionRequired: stripped,
        whyItMatters: "Open decision retained in Project Brief.",
        categoryLabel: "General Scope",
      });
    }
  }

  // 11. Active & Reviewed Conflicts
  const activeConflicts: ExportActiveConflictEntry[] = [];
  const reviewedConflictDecisions: ExportReviewedConflictDecisionEntry[] = [];

  for (const conflict of contradictions) {
    const evA =
      conflict.evidence.find((e) => e.role === "earlier") ?? conflict.evidence[0];
    const evB =
      conflict.evidence.find((e) => e.role === "later") ??
      conflict.evidence[1] ??
      conflict.evidence[0];
    const sevLabel =
      conflict.severity === "critical"
        ? "Critical"
        : conflict.severity === "high"
          ? "High"
          : conflict.severity === "medium"
            ? "Medium"
            : "Low";

    if (conflict.resolutionStatus === "open") {
      activeConflicts.push({
        subject: sanitizeExportText(conflict.title, { preserveNewlines: false }),
        severityLabel: sevLabel,
        earlierSummary: evA
          ? `${evA.sourceLabel}: "${sanitizeExportText(evA.evidenceQuote, { preserveNewlines: false })}"`
          : "Earlier requirement statement",
        laterSummary: evB
          ? `${evB.sourceLabel}: "${sanitizeExportText(evB.evidenceQuote, { preserveNewlines: false })}"`
          : "Later conflicting statement",
        reason: sanitizeExportText(conflict.explanation, {
          preserveNewlines: false,
        }),
        requiredDecision: sanitizeExportText(conflict.suggestedQuestion, {
          preserveNewlines: false,
        }),
        statusLabel: "Open",
      });
    } else if (
      conflict.resolutionStatus === "resolved" ||
      conflict.resolutionStatus === "dismissed"
    ) {
      const actionLabel = conflict.resolutionAction
        ? ACTION_LABELS[conflict.resolutionAction]
        : conflict.resolutionStatus === "dismissed"
          ? "Dismissed as Compatible"
          : "Reviewed Decision";
      const val = conflict.resolutionValue ?? {};
      const preferredText =
        typeof val.finalRequirementText === "string" &&
        val.finalRequirementText.trim()
          ? val.finalRequirementText
          : typeof val.approvedText === "string" && val.approvedText.trim()
            ? val.approvedText
            : "";
      const approvedOutcome = preferredText
        ? sanitizeExportText(preferredText, { preserveNewlines: false })
        : conflict.resolutionAction === "accept_earlier" && evA
          ? `Retained: "${sanitizeExportText(evA.evidenceQuote, { preserveNewlines: false })}"`
          : conflict.resolutionAction === "accept_later" && evB
            ? `Adopted: "${sanitizeExportText(evB.evidenceQuote, { preserveNewlines: false })}"`
            : sanitizeExportText(
                conflict.impactSummary || conflict.explanation,
                { preserveNewlines: false }
              );

      reviewedConflictDecisions.push({
        subject: sanitizeExportText(conflict.title, { preserveNewlines: false }),
        actionLabel,
        approvedOutcome,
        reason:
          sanitizeExportText(conflict.resolutionExplanation, {
            preserveNewlines: false,
          }) || "Confirmed during team conflict review.",
        resolvedAtDisplay: formatIsoDateOrNull(conflict.resolvedAt),
      });
    }
  }

  // 12. Phase 14 Readiness Calculator using canonical synchronized questions & brief!
  const readiness = calculateProjectReadiness({
    projectTitle,
    originalRequest: snapshot.originalRequest,
    requirements: effectiveReqs,
    contradictions,
    brief: synced.brief,
    questions: synced.filteredQuestions,
    messages: snapshot.messages,
    approvedClarifications,
    conflictDetectionStatus: snapshot.conflictDetectionStatus,
    analysisWarnings: snapshot.analysisWarnings,
    pendingSubmittedSessionsCount: snapshot.pendingSubmittedSessionsCount ?? 0,
    isThreadStale: snapshot.isThreadStale,
  });

  const applicableCategoryBreakdown = readiness.categories.filter(
    (c) => c.isApplicable
  );
  const notApplicableCategoryCount =
    readiness.categories.length - applicableCategoryBreakdown.length;

  const openConflicts = contradictions.filter(
    (c) => c.resolutionStatus === "open"
  );

  // Brief discrepancies against exclusions
  discrepancyWarnings.push(
    ...detectBriefDiscrepancies(
      synced.brief.functionalRequirements,
      synced.brief.confirmedScope,
      explicitExclusions,
      openConflicts
    ),
    ...(snapshot.analysisWarnings ?? []).map((w) =>
      sanitizeExportText(w, { preserveNewlines: false })
    ),
    ...readiness.completenessReasons.map((r) =>
      sanitizeExportText(r, { preserveNewlines: false })
    )
  );

  const uniqueWarnings = discrepancyWarnings.filter(
    (w, i, arr) => w.length > 0 && arr.indexOf(w) === i
  );

  const isDraft = Boolean(
    snapshot.hasUnsavedEdits ||
      !snapshot.isSavedProject ||
      openConflicts.length > 0 ||
      readiness.pendingClientResponsesCount > 0 ||
      readiness.analysisCompleteness !== "complete"
  );
  const scopeRevisionLabel = snapshot.isSavedProject
    ? `Revision ${snapshot.scopeRevision ?? 1}`
    : "Guest Session Draft";

  const analysisStateLabel =
    readiness.analysisCompleteness === "complete"
      ? "Analysis Completed"
      : readiness.analysisCompleteness === "stale"
        ? "Pending Follow-Up Re-Analysis"
        : "Partial AI Verification";

  const derivedDocumentStatusLabel =
    snapshot.hasUnsavedEdits && openConflicts.length > 0
      ? "Draft With Unsaved Changes · Conflicts Pending Resolution"
      : snapshot.hasUnsavedEdits
        ? "Draft With Unsaved Changes"
        : openConflicts.length > 0
          ? "Conflicts Pending Resolution"
          : readiness.analysisCompleteness !== "complete" ||
              readiness.pendingClientResponsesCount > 0 ||
              readiness.criticalBlockerCount > 0
            ? "Scope Under Review"
            : readiness.counts.unclear > 0 ||
                readiness.counts.missing > 0 ||
                clientQuestions.length > 0
              ? "Client Clarification Required"
              : readiness.status === "Ready for Development Review"
                ? "Ready for Development Review"
                : "Scope Under Review";

  const applicableIds = new Set(applicableCategoryBreakdown.map((c) => c.key));
  const pendingOptionalAreas: string[] = [];
  if (!timelineAndBudget.budgetConfirmed && !applicableIds.has("budget")) {
    pendingOptionalAreas.push("Budget Reference (optional unless budgeted)");
  }
  if (
    responsibilitiesRows.some((r) => r.status === "To Be Confirmed") &&
    !applicableIds.has("responsibilities") &&
    !applicableIds.has("content_ownership")
  ) {
    pendingOptionalAreas.push("Responsibilities & Content Ownership");
  }
  if (!acceptanceCriteriaConfirmed && !applicableIds.has("acceptance_criteria")) {
    pendingOptionalAreas.push("Acceptance Criteria");
  }

  const readinessTransparencyNote =
    pendingOptionalAreas.length > 0
      ? `Readiness (${readiness.score}/100, base ${readiness.baseScore}/100) evaluates ${readiness.counts.total} extracted requirement(s) across ${applicableCategoryBreakdown.length} applicable category area(s). Unreferenced optional brief areas (${pendingOptionalAreas.join("; ")}) remain Pending Confirmation and do not lower the score until explicit mandatory obligations are added.`
      : `Readiness (${readiness.score}/100, base ${readiness.baseScore}/100) evaluates ${readiness.counts.total} extracted requirement(s) across ${applicableCategoryBreakdown.length} applicable category area(s). All applicable areas in the current scope are accounted for.`;

  const readinessSummaryText = `Score ${readiness.score}/100 (${readiness.status}) — ${readiness.counts.confirmed} Confirmed, ${readiness.counts.unclear} Unclear, ${readiness.counts.missing} Missing, ${readiness.counts.disputed} Disputed, ${readiness.openConflictCount} Open Conflict(s), ${readiness.criticalBlockerCount} Critical Blocker(s).`;

  const disclaimers = [
    readiness.disclaimer,
    "AI-extracted requirements and clarification summaries must be reviewed by the project team and client before formal contracting or pricing.",
  ];

  return {
    projectTitle,
    shortTitle: truncateTitle(projectTitle, 48),
    documentType: "Project Brief",
    exportDateIso,
    exportDateDisplay,
    reviewStatusLabel: derivedDocumentStatusLabel,
    reviewCompletenessLabel: analysisStateLabel,
    analysisStateLabel,
    readinessTransparencyNote,
    pendingOptionalAreas,
    isDraft,
    isSavedProject: Boolean(snapshot.isSavedProject),
    scopeRevisionLabel,
    projectOverview: overviewText,
    projectOverviewEdited: overviewEdited,
    projectObjective: objectiveText,
    projectObjectiveEdited: objectiveEdited,

    readiness,
    readinessSummaryText,
    categoryBreakdown: readiness.categories,
    applicableCategoryBreakdown,
    notApplicableCategoryCount,
    criticalBlockers: readiness.blockers,
    recommendedActions: readiness.recommendations,

    confirmedRequirements,
    unclearRequirements,
    missingRequirements,
    disputedRequirements,

    functionalRequirements,
    designAndTechnicalRequirements,
    technicalConstraints,
    operationalConstraints,
    explicitExclusions,
    disputedBriefNotes,
    timelineAndBudget,

    responsibilitiesRows,
    contentOwnershipSummary:
      sanitizeExportText(synced.brief.contentOwnership, {
        preserveNewlines: false,
      }) || "To be confirmed",
    contentOwnershipEdited: editedSet.has("contentOwnership"),

    deliverables,
    disputedDeliverables,
    acceptanceCriteria: effectiveAcceptance,
    acceptanceCriteriaConfirmed,
    acceptanceCriteriaEdited: acceptanceEdited,

    openDecisions,
    clientQuestions,
    approvedClientDecisions,
    activeConflicts,
    reviewedConflictDecisions,

    analysisCompletenessState: readiness.analysisCompleteness,
    completenessReasons: readiness.completenessReasons,
    discrepancyWarnings: uniqueWarnings,
    disclaimers,
  };
}
