import { formatUtcDateLabel } from "@/lib/formatters/date";
import { sanitizeExportText } from "@/lib/export/export-privacy";
import { calculateProjectReadiness } from "@/lib/readiness/readiness-calculator";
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
  ExportSourceLabel,
  ExportSourceSnapshot,
  ExportTimelineBudgetSummary,
} from "@/types/export-document";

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

function isPlaceholderText(text: string | undefined | null): boolean {
  if (!text) return true;
  const norm = text.trim().toLowerCase();
  return (
    norm.length === 0 ||
    norm === "to be confirmed" ||
    norm === "tbd" ||
    norm === "n/a" ||
    norm === "none"
  );
}

function normalizeDedupeKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f]+/g, " ")
    .trim();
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

function collectDisputedRequirementIds(
  contradictions: WorkspaceContradictionItem[]
): Set<string> {
  const disputed = new Set<string>();
  for (const conflict of contradictions) {
    if (conflict.resolutionStatus !== "open") continue;
    if (conflict.affectedSourceRequirementId) {
      disputed.add(conflict.affectedSourceRequirementId);
    }
    if (conflict.affectedRequirementId) {
      disputed.add(conflict.affectedRequirementId);
    }
    for (const ev of conflict.evidence) {
      if (ev.relevantSourceRequirementId) {
        disputed.add(ev.relevantSourceRequirementId);
      }
      if (ev.relevantRequirementId) {
        disputed.add(ev.relevantRequirementId);
      }
    }
  }
  return disputed;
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

function toExportReqEntry(
  req: Requirement,
  serial: number,
  effectiveStatus: ExportRequirementEntry["status"]
): ExportRequirementEntry {
  const prov = req.provenanceType ?? "original_request";
  return {
    serial,
    title: sanitizeExportText(req.title, { preserveNewlines: false }),
    description: sanitizeExportText(req.description, { preserveNewlines: false }),
    category: req.category,
    categoryLabel: CATEGORY_LABELS[req.category] ?? req.category,
    status: effectiveStatus,
    verificationStatus: req.verificationStatus,
    sourceLabel: mapSourceLabel(req),
    explanation: sanitizeExportText(req.explanation, {
      preserveNewlines: false,
    }),
    isManuallyEdited: prov === "human_edit",
    provenanceType: prov,
  };
}

function buildResponsibilitiesRows(
  requirements: Requirement[],
  disputedIds: Set<string>,
  briefResponsibilities: string,
  briefContentOwnership: string,
  editedFields: Set<string>
): ExportResponsibilityRow[] {
  const rows: ExportResponsibilityRow[] = [];
  const seen = new Set<string>();

  const respEdited = editedFields.has("responsibilities");
  const ownerEdited = editedFields.has("contentOwnership");

  if (!isPlaceholderText(briefContentOwnership) || ownerEdited) {
    const clean = sanitizeExportText(briefContentOwnership, {
      preserveNewlines: false,
    });
    rows.push({
      responsibility: "Content, Copy, Images & Brand Assets",
      assignedTo: clean || "To be confirmed",
      status: ownerEdited
        ? "Edited by Team"
        : isPlaceholderText(clean)
          ? "To Be Confirmed"
          : "Confirmed",
    });
    seen.add("content");
  }

  if (!isPlaceholderText(briefResponsibilities) || respEdited) {
    const clean = sanitizeExportText(briefResponsibilities, {
      preserveNewlines: false,
    });
    rows.push({
      responsibility: "Delivery, Hosting & Maintenance Ownership",
      assignedTo: clean || "To be confirmed",
      status: respEdited
        ? "Edited by Team"
        : isPlaceholderText(clean)
          ? "To Be Confirmed"
          : "Confirmed",
    });
    seen.add("delivery");
  }

  for (const req of requirements) {
    if (
      req.category !== "responsibilities" &&
      req.category !== "content_ownership"
    ) {
      continue;
    }
    if (disputedIds.has(req.id)) continue;
    const isContent = req.category === "content_ownership";
    const key = isContent ? "content" : "delivery";
    if (req.status === "confirmed") {
      if (!seen.has(key)) {
        rows.push({
          responsibility: sanitizeExportText(req.title, {
            preserveNewlines: false,
          }),
          assignedTo: sanitizeExportText(req.description, {
            preserveNewlines: false,
          }),
          status:
            req.provenanceType === "human_edit" ? "Edited by Team" : "Confirmed",
        });
        seen.add(key);
      }
    } else if (!seen.has(key)) {
      rows.push({
        responsibility: sanitizeExportText(req.title, {
          preserveNewlines: false,
        }),
        assignedTo: "To be confirmed",
        status: "To Be Confirmed",
      });
      seen.add(key);
    }
  }

  if (rows.length === 0) {
    rows.push({
      responsibility: "Content & Brand Assets Ownership",
      assignedTo: "To be confirmed",
      status: "To Be Confirmed",
    });
    rows.push({
      responsibility: "Development, Hosting & Maintenance Responsibilities",
      assignedTo: "To be confirmed",
      status: "To Be Confirmed",
    });
  }

  return rows;
}

function buildTimelineBudgetSummary(
  requirements: Requirement[],
  contradictions: WorkspaceContradictionItem[],
  disputedIds: Set<string>,
  briefTimeline: string,
  timelineEdited: boolean
): ExportTimelineBudgetSummary {
  const openConflicts = contradictions.filter(
    (c) => c.resolutionStatus === "open"
  );
  const timelineConflict = openConflicts.some(
    (c) => c.category === "timeline" || c.subtype === "deadline"
  );
  const budgetConflict = openConflicts.some(
    (c) => c.category === "budget" || c.subtype === "budget"
  );

  let timeline = sanitizeExportText(briefTimeline, { preserveNewlines: false });
  if (timelineConflict && !timelineEdited) {
    timeline = "Pending conflict resolution";
  } else if (isPlaceholderText(timeline)) {
    const confirmedTimeline = requirements.find(
      (r) =>
        r.category === "timeline" &&
        r.status === "confirmed" &&
        !disputedIds.has(r.id)
    );
    timeline = confirmedTimeline
      ? sanitizeExportText(confirmedTimeline.description, {
          preserveNewlines: false,
        })
      : "To be confirmed";
  }

  let budget = "To be confirmed";
  if (budgetConflict) {
    budget = "Pending conflict resolution";
  } else {
    const confirmedBudget = requirements.find(
      (r) =>
        r.category === "budget" &&
        r.status === "confirmed" &&
        !disputedIds.has(r.id)
    );
    if (confirmedBudget) {
      budget = sanitizeExportText(
        confirmedBudget.description || confirmedBudget.title,
        { preserveNewlines: false }
      );
    }
  }

  const scheduleConstraints: string[] = [];
  for (const req of requirements) {
    if (req.category === "timeline" && req.status !== "confirmed") {
      scheduleConstraints.push(
        sanitizeExportText(`${req.title}: ${req.description}`, {
          preserveNewlines: false,
        })
      );
    }
  }

  return {
    timeline: timeline || "To be confirmed",
    timelineEdited,
    timelineHasConflict: timelineConflict,
    budget,
    budgetHasConflict: budgetConflict,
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
      `${openConflicts.length} open scope conflict(s) remain under review; conflicting requirements are excluded from confirmed agreed scope until resolved.`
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
  const editedSet = new Set(snapshot.editedBriefFields);

  const readiness = calculateProjectReadiness({
    projectTitle,
    originalRequest: snapshot.originalRequest,
    requirements: snapshot.requirements,
    contradictions,
    brief: snapshot.brief,
    questions: snapshot.questions,
    messages: snapshot.messages,
    approvedClarifications,
    conflictDetectionStatus: snapshot.conflictDetectionStatus,
    analysisWarnings: snapshot.analysisWarnings,
    pendingSubmittedSessionsCount: snapshot.pendingSubmittedSessionsCount ?? 0,
    isThreadStale: snapshot.isThreadStale,
  });

  const disputedIds = collectDisputedRequirementIds(contradictions);
  const openConflictReqConflictTitles = new Map<string, string>();
  for (const c of contradictions) {
    if (c.resolutionStatus !== "open") continue;
    if (c.affectedSourceRequirementId) {
      openConflictReqConflictTitles.set(c.affectedSourceRequirementId, c.title);
    }
    for (const ev of c.evidence) {
      if (ev.relevantSourceRequirementId) {
        openConflictReqConflictTitles.set(ev.relevantSourceRequirementId, c.title);
      }
    }
  }

  const confirmedRequirements: ExportRequirementEntry[] = [];
  const unclearRequirements: ExportRequirementEntry[] = [];
  const missingRequirements: ExportRequirementEntry[] = [];
  const disputedRequirements: ExportRequirementEntry[] = [];
  const exclusionsSet = new Set<string>();
  const exclusionDetails: string[] = [];

  for (const req of snapshot.requirements) {
    if (disputedIds.has(req.id)) {
      disputedRequirements.push(
        toExportReqEntry(req, disputedRequirements.length + 1, "disputed")
      );
      continue;
    }

    if (req.category === "exclusions" && req.status === "confirmed") {
      const text = sanitizeExportText(req.description || req.title, {
        preserveNewlines: false,
      });
      if (text && !exclusionsSet.has(normalizeDedupeKey(text))) {
        exclusionsSet.add(normalizeDedupeKey(text));
        exclusionDetails.push(text);
      }
      confirmedRequirements.push(
        toExportReqEntry(req, confirmedRequirements.length + 1, "confirmed")
      );
      continue;
    }

    if (req.status === "confirmed") {
      confirmedRequirements.push(
        toExportReqEntry(req, confirmedRequirements.length + 1, "confirmed")
      );
    } else if (req.status === "unclear") {
      unclearRequirements.push(
        toExportReqEntry(req, unclearRequirements.length + 1, "unclear")
      );
    } else {
      missingRequirements.push(
        toExportReqEntry(req, missingRequirements.length + 1, "missing")
      );
    }
  }

  // Brief constraints & exclusions
  for (const item of snapshot.brief.constraintsAndExclusions) {
    const clean = sanitizeExportText(item, { preserveNewlines: false });
    if (!isPlaceholderText(clean) && !exclusionsSet.has(normalizeDedupeKey(clean))) {
      exclusionsSet.add(normalizeDedupeKey(clean));
      exclusionDetails.push(clean);
    }
  }

  // Functional requirements (deduplicated confirmed features/scope/pages + safe brief lines)
  const functionalRequirements: string[] = [];
  const funcSeen = new Set<string>();
  for (const req of confirmedRequirements) {
    if (
      req.category === "features" ||
      req.category === "scope" ||
      req.category === "pages" ||
      req.category === "project_type"
    ) {
      const label =
        req.description && req.description.toLowerCase() !== req.title.toLowerCase()
          ? `${req.title}: ${req.description}`
          : req.title;
      const norm = normalizeDedupeKey(req.title);
      if (!funcSeen.has(norm)) {
        funcSeen.add(norm);
        functionalRequirements.push(label);
      }
    }
  }
  for (const line of snapshot.brief.functionalRequirements) {
    const clean = sanitizeExportText(line, { preserveNewlines: false });
    if (isPlaceholderText(clean)) continue;
    const norm = normalizeDedupeKey(clean);
    if (
      !funcSeen.has(norm) &&
      !exclusionsSet.has(norm) &&
      !Array.from(funcSeen).some((existing) => norm.includes(existing) && existing.length > 8)
    ) {
      funcSeen.add(norm);
      functionalRequirements.push(clean);
    }
  }

  // Design & Technical requirements
  const designAndTechnicalRequirements: string[] = [];
  const technicalConstraints: string[] = [];
  const designSeen = new Set<string>();
  const techSeen = new Set<string>();

  for (const req of confirmedRequirements) {
    if (req.category === "design") {
      const val = `${req.title}: ${req.description}`;
      const norm = normalizeDedupeKey(req.title);
      if (!designSeen.has(norm)) {
        designSeen.add(norm);
        designAndTechnicalRequirements.push(val);
      }
    } else if (req.category === "constraints") {
      const val = `${req.title}: ${req.description}`;
      const norm = normalizeDedupeKey(req.title);
      if (!techSeen.has(norm)) {
        techSeen.add(norm);
        technicalConstraints.push(val);
      }
    }
  }
  for (const item of snapshot.brief.designRequirements) {
    const clean = sanitizeExportText(item, { preserveNewlines: false });
    if (
      !isPlaceholderText(clean) &&
      !designSeen.has(normalizeDedupeKey(clean))
    ) {
      designSeen.add(normalizeDedupeKey(clean));
      designAndTechnicalRequirements.push(clean);
    }
  }

  const timelineAndBudget = buildTimelineBudgetSummary(
    snapshot.requirements,
    contradictions,
    disputedIds,
    snapshot.brief.timeline,
    editedSet.has("timeline")
  );

  const responsibilitiesRows = buildResponsibilitiesRows(
    snapshot.requirements,
    disputedIds,
    snapshot.brief.responsibilities,
    snapshot.brief.contentOwnership,
    editedSet
  );

  const reqById = new Map(snapshot.requirements.map((r) => [r.id, r]));

  // Deliverables: exclude deliverables whose linked requirement was rejected or pure exclusion
  const deliverables: ExportDeliverableEntry[] = [];
  for (const d of snapshot.deliverables) {
    const linked = reqById.get(d.requirementId);
    if (
      d.source === "ai" &&
      linked &&
      (linked.category === "exclusions" ||
        linked.verificationStatus === "rejected")
    ) {
      continue;
    }
    const awaitingConflict = Boolean(
      (linked && disputedIds.has(linked.id)) ||
        openConflictReqConflictTitles.has(d.requirementId)
    );
    const sourceLabel: ExportSourceLabel =
      d.source === "manual"
        ? "Manual Addition"
        : linked
          ? mapSourceLabel(linked)
          : "Original Request";

    deliverables.push({
      serial: deliverables.length + 1,
      title: sanitizeExportText(d.title, { preserveNewlines: false }),
      isCompleted: Boolean(d.isCompleted),
      sourceLabel,
      isEdited: Boolean(d.isEdited),
      awaitingConflictReview: awaitingConflict,
    });
  }

  // Acceptance Criteria
  const acceptanceText = sanitizeExportText(snapshot.brief.acceptanceCriteria, {
    preserveNewlines: false,
  });
  const confirmedAcceptanceReq = confirmedRequirements.find(
    (r) => r.category === "acceptance_criteria"
  );
  const effectiveAcceptance = !isPlaceholderText(acceptanceText)
    ? acceptanceText
    : confirmedAcceptanceReq
      ? confirmedAcceptanceReq.description
      : "To be confirmed — acceptance criteria require explicit sign-off rules before development.";
  const acceptanceCriteriaConfirmed =
    !isPlaceholderText(acceptanceText) || Boolean(confirmedAcceptanceReq);

  // Approved client answers (deduped)
  const approvedClientDecisions: ExportApprovedDecisionEntry[] = [];
  const approvedQuestionSet = new Set<string>();
  for (const item of approvedClarifications) {
    const qText = sanitizeExportText(item.questionText, {
      preserveNewlines: false,
    });
    const aText = sanitizeExportText(item.answerText, {
      preserveNewlines: false,
    });
    if (!qText || !aText) continue;
    approvedQuestionSet.add(normalizeDedupeKey(qText));
    approvedClientDecisions.push({
      questionText: qText,
      answerText: aText,
      approvedAtDisplay: formatIsoDateOrNull(item.approvedAt),
    });
  }

  // Open decisions (Disputed -> Missing -> Unclear -> extra brief openDecisions)
  const openDecisions: ExportOpenDecisionRow[] = [];
  const openDecisionSeen = new Set<string>();
  for (const req of disputedRequirements) {
    const norm = normalizeDedupeKey(req.title);
    openDecisionSeen.add(norm);
    openDecisions.push({
      priority: "High",
      decisionRequired: `${req.title} (Conflicting statements)`,
      whyItMatters: req.explanation || "Active contradiction prevents scope lock.",
      categoryLabel: req.categoryLabel,
    });
  }
  for (const req of missingRequirements) {
    const norm = normalizeDedupeKey(req.title);
    if (openDecisionSeen.has(norm)) continue;
    openDecisionSeen.add(norm);
    const isHigh =
      req.category === "timeline" ||
      req.category === "budget" ||
      req.category === "acceptance_criteria" ||
      req.category === "content_ownership" ||
      req.category === "pages";
    openDecisions.push({
      priority: isHigh ? "High" : "Medium",
      decisionRequired: req.title,
      whyItMatters: req.explanation || req.description,
      categoryLabel: req.categoryLabel,
    });
  }
  for (const req of unclearRequirements) {
    const norm = normalizeDedupeKey(req.title);
    if (openDecisionSeen.has(norm)) continue;
    openDecisionSeen.add(norm);
    openDecisions.push({
      priority: req.category === "timeline" ? "High" : "Medium",
      decisionRequired: req.title,
      whyItMatters: req.explanation || req.description,
      categoryLabel: req.categoryLabel,
    });
  }
  for (const item of snapshot.brief.openDecisions) {
    const clean = sanitizeExportText(item, { preserveNewlines: false });
    if (isPlaceholderText(clean)) continue;
    const norm = normalizeDedupeKey(clean);
    if (!openDecisionSeen.has(norm)) {
      openDecisionSeen.add(norm);
      openDecisions.push({
        priority: "Medium",
        decisionRequired: clean,
        whyItMatters: "Open decision retained in Project Brief.",
        categoryLabel: "General Scope",
      });
    }
  }

  // Outstanding client questions (excluding ones already resolved verbatim by approved answers)
  const sortedQuestions = [...snapshot.questions].sort(
    (a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
  );
  const clientQuestions: ExportQuestionEntry[] = [];
  for (const q of sortedQuestions) {
    const qClean = sanitizeExportText(q.question, { preserveNewlines: false });
    if (!qClean) continue;
    if (approvedQuestionSet.has(normalizeDedupeKey(qClean))) {
      continue;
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

  // Conflicts (Active vs Reviewed Decisions)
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
      const approvedOutcome =
        typeof val.approvedText === "string" && val.approvedText.trim()
          ? sanitizeExportText(val.approvedText, { preserveNewlines: false })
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
          }) || "Confirmed during engineering conflict review.",
        resolvedAtDisplay: formatIsoDateOrNull(conflict.resolvedAt),
      });
    }
  }

  const openConflicts = contradictions.filter(
    (c) => c.resolutionStatus === "open"
  );
  const discrepancyWarnings = [
    ...detectBriefDiscrepancies(
      snapshot.brief.functionalRequirements,
      snapshot.brief.confirmedScope,
      exclusionDetails,
      openConflicts
    ),
    ...(snapshot.analysisWarnings ?? []).map((w) =>
      sanitizeExportText(w, { preserveNewlines: false })
    ),
    ...readiness.completenessReasons.map((r) =>
      sanitizeExportText(r, { preserveNewlines: false })
    ),
  ].filter((w, i, arr) => w.length > 0 && arr.indexOf(w) === i);

  const isDraft = Boolean(
    snapshot.hasUnsavedEdits || !snapshot.isSavedProject
  );
  const scopeRevisionLabel = snapshot.isSavedProject
    ? snapshot.hasUnsavedEdits
      ? `Revision ${snapshot.scopeRevision ?? 1} (Unsaved Draft Edits)`
      : `Revision ${snapshot.scopeRevision ?? 1}`
    : "Guest Session Draft";

  const readinessSummaryText = `Score ${readiness.score}/100 (${readiness.status}) — ${readiness.counts.confirmed} Confirmed, ${readiness.counts.unclear} Unclear, ${readiness.counts.missing} Missing, ${readiness.counts.disputed} Disputed, ${readiness.openConflictCount} Open Conflict(s), ${readiness.criticalBlockerCount} Critical Blocker(s).`;

  const disclaimers = [
    readiness.disclaimer,
    "AI-extracted requirements and clarification summaries must be reviewed by the project team and client before formal contracting or pricing.",
  ];

  const overviewText =
    sanitizeExportText(snapshot.brief.projectOverview, {
      preserveNewlines: true,
    }) ||
    sanitizeExportText(snapshot.projectSummary, { preserveNewlines: true });
  const objectiveText =
    sanitizeExportText(snapshot.brief.objective, { preserveNewlines: true }) ||
    "To be confirmed";

  return {
    projectTitle,
    shortTitle: truncateTitle(projectTitle, 48),
    documentType: "Project Brief",
    exportDateIso,
    exportDateDisplay,
    reviewStatusLabel: readiness.status,
    isDraft,
    isSavedProject: Boolean(snapshot.isSavedProject),
    scopeRevisionLabel,
    projectOverview: overviewText,
    projectOverviewEdited: editedSet.has("projectOverview"),
    projectObjective: objectiveText,
    projectObjectiveEdited: editedSet.has("objective"),

    readiness,
    readinessSummaryText,
    categoryBreakdown: readiness.categories,
    criticalBlockers: readiness.blockers,
    recommendedActions: readiness.recommendations,

    confirmedRequirements,
    unclearRequirements,
    missingRequirements,
    disputedRequirements,

    functionalRequirements,
    designAndTechnicalRequirements,
    technicalConstraints,
    explicitExclusions: exclusionDetails,
    timelineAndBudget,

    responsibilitiesRows,
    contentOwnershipSummary:
      sanitizeExportText(snapshot.brief.contentOwnership, {
        preserveNewlines: false,
      }) || "To be confirmed",
    contentOwnershipEdited: editedSet.has("contentOwnership"),

    deliverables,
    acceptanceCriteria: effectiveAcceptance,
    acceptanceCriteriaConfirmed,
    acceptanceCriteriaEdited: editedSet.has("acceptanceCriteria"),

    openDecisions,
    clientQuestions,
    approvedClientDecisions,
    activeConflicts,
    reviewedConflictDecisions,

    analysisCompletenessState: readiness.analysisCompleteness,
    completenessReasons: readiness.completenessReasons,
    discrepancyWarnings,
    disclaimers,
  };
}
