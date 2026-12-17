import {
  buildFallbackQuestion,
  inferQuestionPriority,
} from "@/lib/formatters/question-prioritizer";
import { collectSafeDisputedRequirementIds } from "@/lib/verification/conflict-requirement-match";
import type {
  ClarificationPriority,
  ProjectBrief,
  Requirement,
  RequirementCategory,
} from "@/types/analysis";
import type { WorkspaceContradictionItem } from "@/types/contradiction";
import type {
  AnalysisCompletenessState,
  ReadinessActionLink,
  ReadinessBlocker,
  ReadinessSuggestedQuestion,
} from "@/types/readiness";
import type {
  ApprovedClarificationContext,
  BriefFieldKey,
  WorkspaceQuestion,
} from "@/types/workspace";

export interface DetectedProjectContext {
  isStaticInformational: boolean;
  impliesAccountsOrRoles: boolean;
  impliesPaymentsOrEcommerce: boolean;
  impliesMobile: boolean;
  impliesDatabaseOrApi: boolean;
}

const BRIEF_CATEGORY_MAP: Record<RequirementCategory, BriefFieldKey> = {
  objective: "objective",
  project_type: "projectOverview",
  scope: "confirmedScope",
  pages: "confirmedScope",
  features: "functionalRequirements",
  design: "designRequirements",
  content_ownership: "contentOwnership",
  timeline: "timeline",
  budget: "openDecisions",
  constraints: "constraintsAndExclusions",
  responsibilities: "responsibilities",
  acceptance_criteria: "acceptanceCriteria",
  exclusions: "constraintsAndExclusions",
};

const BRIEF_SECTION_LABELS: Record<BriefFieldKey, string> = {
  projectOverview: "Project Overview",
  objective: "Objective",
  confirmedScope: "Confirmed Scope",
  functionalRequirements: "Functional Requirements",
  designRequirements: "Design Requirements",
  constraintsAndExclusions: "Constraints & Exclusions",
  timeline: "Timeline",
  responsibilities: "Responsibilities",
  contentOwnership: "Content Ownership",
  acceptanceCriteria: "Acceptance Criteria",
  openDecisions: "Open Decisions",
};

export function mapCategoryToBriefField(
  category: RequirementCategory
): BriefFieldKey {
  return BRIEF_CATEGORY_MAP[category] ?? "openDecisions";
}

export function detectProjectContext(params: {
  projectTitle?: string;
  originalRequest?: string;
  requirements: Requirement[];
}): DetectedProjectContext {
  const activeRequirements = params.requirements.filter(
    (req) => req.category !== "exclusions" && req.status !== "missing"
  );
  const corpus = [
    params.projectTitle ?? "",
    params.originalRequest ?? "",
    ...activeRequirements.map((r) => `${r.title} ${r.description}`),
  ]
    .join(" ")
    .toLowerCase();

  const impliesAccountsOrRoles =
    /\b(account|accounts|login|sign[- ]?in|sign[- ]?up|auth|authentication|rbac|role|roles|admin|member|portal|dashboard|saas)\b/.test(
      corpus
    );
  const impliesPaymentsOrEcommerce =
    /\b(store|ecommerce|e-commerce|shop|checkout|stripe|razorpay|paypal|payment|payments|billing|subscription|cart|catalog|roastery|order|orders)\b/.test(
      corpus
    );
  const impliesMobile =
    /\b(mobile app|ios|android|react native|flutter|app store|play store|push notification|offline mode)\b/.test(
      corpus
    );
  const impliesDatabaseOrApi =
    impliesAccountsOrRoles ||
    impliesPaymentsOrEcommerce ||
    /\b(database|postgres|supabase|api|backend|crud|persist|storage|cms)\b/.test(
      corpus
    );

  const staticKeywords =
    /\b(static|brochure|informational|landing page|portfolio|bakery|showcase website|company website)\b/.test(
      corpus
    );
  const isStaticInformational =
    staticKeywords &&
    !impliesAccountsOrRoles &&
    !impliesPaymentsOrEcommerce &&
    !impliesMobile;

  return {
    isStaticInformational,
    impliesAccountsOrRoles,
    impliesPaymentsOrEcommerce,
    impliesMobile,
    impliesDatabaseOrApi,
  };
}

const GENERIC_MATCH_STOPWORDS = new Set([
  "project",
  "website",
  "application",
  "system",
  "client",
  "required",
  "requirements",
  "missing",
  "unclear",
  "details",
  "clarify",
  "scope",
  "design",
  "expectation",
  "needs",
  "need",
  "work",
]);

function findMatchingQuestion(
  req: Requirement,
  questions: Array<
    Pick<
      WorkspaceQuestion,
      "id" | "requirementId" | "question" | "priority" | "reason"
    >
  >
): Pick<
  WorkspaceQuestion,
  "id" | "requirementId" | "question" | "priority" | "reason"
> | null {
  const direct = questions.find((q) => q.requirementId === req.id);
  if (direct) return direct;

  const titleWords = req.title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !GENERIC_MATCH_STOPWORDS.has(w));
  if (titleWords.length === 0) return null;

  return (
    questions.find((q) => {
      const qLower = q.question.toLowerCase();
      const matchedCount = titleWords.filter((word) => qLower.includes(word)).length;
      return matchedCount >= Math.min(2, titleWords.length);
    }) ?? null
  );
}

function buildRequirementActions(
  req: Requirement,
  relatedQuestionId: string | null,
  suggestedQuestion: ReadinessSuggestedQuestion
): ReadinessActionLink[] {
  const actions: ReadinessActionLink[] = [
    {
      type: "view_requirement",
      label: "View Requirement",
      targetId: req.id,
    },
  ];

  const primaryRef = req.evidenceReferences?.[0];
  if (
    primaryRef &&
    typeof primaryRef.evidenceStart === "number" &&
    typeof primaryRef.evidenceEnd === "number"
  ) {
    actions.push({
      type: "view_evidence",
      label: "View Evidence",
      targetId: req.id,
      messageId: primaryRef.messageId,
      evidenceStart: primaryRef.evidenceStart,
      evidenceEnd: primaryRef.evidenceEnd,
    });
  } else if (
    req.status !== "missing" &&
    typeof req.evidenceStart === "number" &&
    typeof req.evidenceEnd === "number"
  ) {
    actions.push({
      type: "view_evidence",
      label: "View Evidence",
      targetId: req.id,
      messageId: req.sourceMessageId ?? "msg-1",
      evidenceStart: req.evidenceStart,
      evidenceEnd: req.evidenceEnd,
    });
  }

  if (relatedQuestionId) {
    actions.push({
      type: "view_question",
      label: "View Related Question",
      targetId: relatedQuestionId,
    });
  } else {
    actions.push({
      type: "ask_client",
      label: "Ask Client",
      targetId: req.id,
    });
  }

  const briefKey = mapCategoryToBriefField(req.category);
  actions.push({
    type: "open_brief",
    label: `Open Brief (${BRIEF_SECTION_LABELS[briefKey]})`,
    targetId: briefKey,
  });

  // Ensure suggestedQuestion is used by callers even when question exists
  void suggestedQuestion;
  return actions;
}

function isIrrelevantStaticMissingRequirement(
  req: Requirement,
  context: DetectedProjectContext,
  originalRequest: string
): boolean {
  if (req.status !== "missing") return false;
  const text = `${req.title} ${req.description}`.toLowerCase();
  const requestLower = originalRequest.toLowerCase();

  if (
    !context.impliesAccountsOrRoles &&
    /\b(auth|login|account|rbac|role|permission|user management)\b/.test(text) &&
    !/\b(auth|login|account|role|admin)\b/.test(requestLower)
  ) {
    return true;
  }

  if (
    !context.impliesPaymentsOrEcommerce &&
    /\b(payment|stripe|checkout|billing|subscription|cart)\b/.test(text) &&
    !/\b(payment|stripe|checkout|billing|subscription|store)\b/.test(requestLower)
  ) {
    return true;
  }

  if (
    !context.impliesMobile &&
    /\b(ios|android|mobile app|offline mode|push notification)\b/.test(text) &&
    !/\b(ios|android|mobile|offline)\b/.test(requestLower)
  ) {
    return true;
  }

  return false;
}

function classifyRequirementBlockerSeverity(params: {
  req: Requirement;
  matchedQuestionPriority: ClarificationPriority | null;
  context: DetectedProjectContext;
  requirementCount: number;
}): "critical" | "important" {
  const { req, matchedQuestionPriority, context, requirementCount } = params;

  if (req.status === "missing") {
    if (
      req.category === "objective" ||
      req.category === "project_type" ||
      req.category === "scope" ||
      req.category === "features" ||
      req.category === "pages"
    ) {
      return "critical";
    }

    if (
      req.category === "content_ownership" &&
      (context.impliesPaymentsOrEcommerce || matchedQuestionPriority === "HIGH")
    ) {
      return "critical";
    }

    if (
      req.category === "acceptance_criteria" &&
      (context.impliesAccountsOrRoles ||
        context.impliesPaymentsOrEcommerce ||
        requirementCount >= 6 ||
        matchedQuestionPriority === "HIGH")
    ) {
      return "critical";
    }

    if (matchedQuestionPriority === "HIGH") {
      return "critical";
    }

    return "important";
  }

  // Unclear requirement
  if (
    matchedQuestionPriority === "HIGH" &&
    (req.category === "objective" ||
      req.category === "scope" ||
      req.category === "features" ||
      req.category === "constraints" ||
      req.category === "timeline")
  ) {
    return "critical";
  }

  return "important";
}

function buildDomainSpecificWhyItBlocks(req: Requirement): string {
  const isMissing = req.status === "missing";
  switch (req.category) {
    case "objective":
      return isMissing
        ? "Defining the primary business objective ensures page layout, copy, and key user journeys align."
        : "Clarifying the primary business goal aligns design structure and calls to action.";
    case "pages":
      return isMissing
        ? "Confirmed page or screen names determine navigation architecture and layout effort."
        : "Specifying the exact list of included pages prevents scope drift during build.";
    case "timeline":
      return isMissing
        ? "A concrete target launch date and milestone sequence are needed to schedule delivery and testing."
        : "Ambiguous timing prevents realistic sprint planning and QA buffering.";
    case "content_ownership":
      return isMissing
        ? "Unassigned copywriting, logo, and media ownership commonly delays site completion and launch."
        : "Clarifying who supplies copy and branding assets prevents handoff bottlenecks.";
    case "responsibilities":
      return isMissing
        ? "Confirming domain, hosting, SSL, and ongoing maintenance ownership prevents launch-day blockers."
        : "Unclear technical ownership leaves deployment and post-launch maintenance unresourced.";
    case "acceptance_criteria":
      return isMissing
        ? "Explicit browser, performance, and sign-off criteria establish how team and client verify completion."
        : "Refining measurable acceptance thresholds prevents subjective QA sign-off delays.";
    case "design":
      return "Subjective visual wording needs brand references, colours, or layout direction before UI implementation.";
    case "budget":
      return "Confirming budget boundaries ensures feature and architecture decisions match cost constraints.";
    default:
      return isMissing
        ? `Unresolved missing ${req.category.replace(/_/g, " ")} decision prevents complete scoping.`
        : "Ambiguous wording leaves room for misinterpretation during estimation or delivery.";
  }
}

function buildSuggestedQuestionForReq(
  req: Requirement,
  priority: ClarificationPriority,
  allReqs: Requirement[]
): ReadinessSuggestedQuestion {
  const fallback = buildFallbackQuestion(req, allReqs);
  return {
    question: fallback.question,
    priority,
    reason: fallback.reason,
  };
}

export function detectReadinessBlockers(params: {
  projectTitle?: string;
  originalRequest?: string;
  requirements: Requirement[];
  contradictions: WorkspaceContradictionItem[];
  questions: Array<
    Pick<
      WorkspaceQuestion,
      "id" | "requirementId" | "question" | "priority" | "reason"
    > & { stableQuestionId?: string }
  >;
  approvedClarifications?: ApprovedClarificationContext[];
  brief?: Partial<ProjectBrief> | null;
  pendingSubmittedSessionsCount: number;
  analysisCompleteness: AnalysisCompletenessState;
  completenessReasons: string[];
}): {
  blockers: ReadinessBlocker[];
  disputedReqIds: Set<string>;
} {
  const blockers: ReadinessBlocker[] = [];
  const context = detectProjectContext({
    projectTitle: params.projectTitle,
    originalRequest: params.originalRequest,
    requirements: params.requirements,
  });

  const openConflicts = params.contradictions.filter(
    (c) => c.resolutionStatus === "open"
  );

  // Track disputed requirements once even if hit by multiple open conflicts,
  // filtering corrupted cross-topic clarification bindings while honoring direct links.
  const disputedReqIds = collectSafeDisputedRequirementIds(
    params.requirements,
    openConflicts
  );

  for (const conflict of openConflicts) {
    const linkedReqIds = collectSafeDisputedRequirementIds(
      params.requirements,
      [conflict]
    );

    const actions: ReadinessActionLink[] = [
      {
        type: "review_conflict",
        label: "Review Conflict",
        targetId: conflict.id,
      },
    ];

    const firstEvidenceWithOffsets = (conflict.evidence ?? []).find(
      (ev) =>
        ev.messageId &&
        typeof ev.evidenceStart === "number" &&
        typeof ev.evidenceEnd === "number"
    );
    if (firstEvidenceWithOffsets) {
      actions.push({
        type: "view_evidence",
        label: "View Evidence",
        targetId: conflict.id,
        messageId: firstEvidenceWithOffsets.messageId,
        evidenceStart: firstEvidenceWithOffsets.evidenceStart,
        evidenceEnd: firstEvidenceWithOffsets.evidenceEnd,
      });
    }

    const primaryReqId = Array.from(linkedReqIds)[0] ?? null;
    if (primaryReqId) {
      actions.push({
        type: "view_requirement",
        label: "View Requirement",
        targetId: primaryReqId,
      });
    }

    const relatedQ = primaryReqId
      ? params.questions.find((q) => q.requirementId === primaryReqId)
      : undefined;
    if (relatedQ) {
      actions.push({
        type: "view_question",
        label: "View Related Question",
        targetId: relatedQ.id,
      });
    }

    const isCriticalConflict =
      conflict.severity === "critical" || conflict.severity === "high";

    blockers.push({
      id: `blocker-conflict-${conflict.id}`,
      code: `OPEN_CONFLICT_${conflict.severity.toUpperCase()}`,
      title: `Open ${conflict.severity} conflict: ${conflict.title}`,
      severity: isCriticalConflict ? "critical" : "important",
      category: conflict.category.replace(/_/g, " "),
      reason: conflict.explanation,
      whyItBlocks:
        isCriticalConflict
          ? "Unresolved high/critical contradiction caps readiness at 59 and blocks reliable scoping until a human decision is recorded."
          : "Unresolved contradiction leaves affected scope disputed until reviewed or dismissed.",
      sourceRequirementIds: Array.from(linkedReqIds),
      sourceConflictIds: [conflict.id],
      relatedQuestionIds: relatedQ ? [relatedQ.id] : [],
      actions,
      suggestedQuestion: conflict.suggestedQuestion
        ? {
            question: conflict.suggestedQuestion,
            priority: isCriticalConflict ? "HIGH" : "MEDIUM",
            reason: conflict.impactSummary || conflict.explanation,
          }
        : undefined,
    });
  }

  if (params.analysisCompleteness !== "complete") {
    const isStale = params.analysisCompleteness === "stale";
    blockers.push({
      id: `blocker-analysis-${params.analysisCompleteness}`,
      code: isStale ? "STALE_FOLLOWUP_THREAD" : "PARTIAL_CONFLICT_ANALYSIS",
      title: isStale
        ? "New follow-up messages have not been re-analyzed"
        : "Conflict analysis was incomplete",
      severity: "critical",
      category: "analysis completeness",
      reason:
        params.completenessReasons[0] ??
        (isStale
          ? "Follow-up client messages exist after the latest AI analysis."
          : "Automated semantic verification did not finish completely."),
      whyItBlocks:
        "Readiness cannot exceed 69 or be marked Ready until the latest client messages and conflict checks finish running.",
      sourceRequirementIds: [],
      sourceConflictIds: [],
      relatedQuestionIds: [],
      actions: [
        isStale
          ? {
              type: "reanalyze_thread",
              label: "Re-analyze Thread",
              targetId: null,
            }
          : {
              type: "review_conflict",
              label: "Review Conflicts Tab",
              targetId: null,
            },
      ],
    });
  }

  if (params.pendingSubmittedSessionsCount > 0) {
    blockers.push({
      id: "blocker-pending-client-responses",
      code: "PENDING_CLIENT_RESPONSES",
      title: `${params.pendingSubmittedSessionsCount} client clarification submission${
        params.pendingSubmittedSessionsCount === 1 ? "" : "s"
      } awaiting review`,
      severity: "important",
      category: "clarification workflow",
      reason:
        "The client has submitted clarification responses that have not yet been reviewed and approved into requirements.",
      whyItBlocks:
        "Client answers do not count toward readiness until an engineer reviews and approves the resulting scope changes.",
      sourceRequirementIds: [],
      sourceConflictIds: [],
      relatedQuestionIds: [],
      actions: [
        {
          type: "review_client_response",
          label: "Review Client Response",
          targetId: null,
        },
      ],
    });
  }

  for (const req of params.requirements) {
    if (req.status === "confirmed") continue;
    if (disputedReqIds.has(req.id)) continue; // Avoid double-counting open conflicts
    if (
      isIrrelevantStaticMissingRequirement(
        req,
        context,
        params.originalRequest ?? ""
      )
    ) {
      continue;
    }

    const matchedQuestion = findMatchingQuestion(req, params.questions);
    const severity = classifyRequirementBlockerSeverity({
      req,
      matchedQuestionPriority: matchedQuestion?.priority ?? null,
      context,
      requirementCount: params.requirements.length,
    });
    const inferredPriority = inferQuestionPriority(req);
    const priority: ClarificationPriority =
      severity === "critical"
        ? "HIGH"
        : matchedQuestion?.priority ?? inferredPriority;
    const suggestedQuestion = matchedQuestion
      ? {
          question: matchedQuestion.question,
          priority,
          reason: matchedQuestion.reason,
        }
      : buildSuggestedQuestionForReq(req, priority, params.requirements);

    blockers.push({
      id: `blocker-req-${req.id}`,
      code:
        req.status === "missing"
          ? `MISSING_${req.category.toUpperCase()}`
          : `UNCLEAR_${req.category.toUpperCase()}`,
      title:
        req.status === "missing"
          ? `Missing: ${req.title}`
          : `Needs clarity: ${req.title}`,
      severity,
      category: req.category.replace(/_/g, " "),
      reason: req.explanation || req.description,
      whyItBlocks: buildDomainSpecificWhyItBlocks(req),
      sourceRequirementIds: [req.id],
      sourceConflictIds: [],
      relatedQuestionIds: matchedQuestion ? [matchedQuestion.id] : [],
      actions: buildRequirementActions(
        req,
        matchedQuestion?.id ?? null,
        suggestedQuestion
      ),
      suggestedQuestion,
    });
  }

  // Check for HIGH-priority unresolved open questions that are not already covered by
  // an extracted blocker (prevents 100/100 "Ready" status on incomplete requirement snapshots)
  const coveredReqIds = new Set(
    blockers.flatMap((b) => b.sourceRequirementIds)
  );
  const coveredQuestionIds = new Set(
    blockers.flatMap((b) => b.relatedQuestionIds)
  );
  const reqById = new Map(params.requirements.map((r) => [r.id, r]));
  const approvedQuestionIds = new Set<string>();
  const approvedQuestionTexts = new Set<string>();
  const approvedReqIds = new Set<string>();
  for (const item of params.approvedClarifications ?? []) {
    if (item.stableQuestionId) approvedQuestionIds.add(item.stableQuestionId);
    const qNorm = item.questionText.trim().toLowerCase();
    if (qNorm) approvedQuestionTexts.add(qNorm);
    if (item.targetSourceRequirementId) approvedReqIds.add(item.targetSourceRequirementId);
  }

  for (const q of params.questions) {
    if (q.priority !== "HIGH") continue;
    if (coveredQuestionIds.has(q.id) || coveredReqIds.has(q.requirementId)) {
      continue;
    }
    const stableId = q.stableQuestionId ?? q.id;
    const qNorm = q.question.trim().toLowerCase();
    const linked = reqById.get(q.requirementId);
    if (linked && linked.status === "confirmed") {
      continue;
    }
    if (
      approvedQuestionIds.has(stableId) ||
      approvedQuestionIds.has(q.id) ||
      approvedQuestionTexts.has(qNorm) ||
      (!linked && approvedReqIds.has(q.requirementId))
    ) {
      continue;
    }
    blockers.push({
      id: `blocker-question-${q.id}`,
      code: "OPEN_MANDATORY_QUESTION",
      title: `Unresolved high-priority decision: ${q.question}`,
      severity: "critical",
      category: "open decision",
      reason: q.reason || "High-priority client question remains unanswered.",
      whyItBlocks:
        "High-priority clarification questions must be resolved and approved before scope can be signed off.",
      sourceRequirementIds: [],
      sourceConflictIds: [],
      relatedQuestionIds: [q.id],
      actions: [
        {
          type: "view_question",
          label: "View Related Question",
          targetId: q.id,
        },
      ],
    });
  }

  // Sort critical first, then important
  blockers.sort((a, b) => {
    if (a.severity === b.severity) return 0;
    return a.severity === "critical" ? -1 : 1;
  });

  return { blockers, disputedReqIds };
}
