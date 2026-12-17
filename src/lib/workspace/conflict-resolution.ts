import {
  buildVerifiedProjectSummary,
  computeSummaryCounts,
} from "@/lib/formatters/brief-generator";
import { normalizeAndConsolidateDeliverables } from "@/lib/formatters/checklist-generator";
import {
  extractFunctionalClausesFromScopeText,
  reconcilePageCountInAcceptanceText,
  syncResolvedPageCountAcrossAcceptance,
} from "@/lib/workspace/clarification-sync";
import {
  extractBudgetClaims,
  extractDeadlineClaims,
  extractDesignThemeClaims,
  extractFeaturePolarityClaims,
  extractNumericCountClaims,
  extractOwnershipClaims,
  extractPlatformClaims,
  extractTechStackClaims,
} from "@/lib/verification/contradiction-normalizers";
import { isRequirementCompatibleWithConflict } from "@/lib/verification/conflict-requirement-match";
import { buildCurrentProjectOverview } from "@/lib/workspace/project-state-reconciler";
import type {
  ClarificationPriority,
  ProjectBrief,
  Requirement,
} from "@/types/analysis";
import type {
  ContradictionResolutionStatus,
  WorkspaceContradictionItem,
} from "@/types/contradiction";
import type {
  ApprovedClarificationContext,
  BriefFieldKey,
  WorkspaceAnalysisSession,
  WorkspaceDeliverable,
  WorkspaceQuestion,
} from "@/types/workspace";

export type ResolvableConflictAction =
  | "accept_earlier"
  | "accept_later"
  | "manual_clarified"
  | "accept_revised"
  | "dismiss_false_positive";

export interface BriefDiffPreview {
  field: BriefFieldKey;
  label: string;
  before: string;
  after: string;
}

export interface DeliverableDiffPreview {
  action: "keep" | "add" | "update" | "remove";
  title: string;
  afterTitle?: string;
}

export interface QuestionDiffPreview {
  action: "keep" | "add" | "remove";
  question: string;
}

export interface ConflictResolutionPreview {
  conflictId: string;
  action: ResolvableConflictAction;
  targetStatus: Exclude<ContradictionResolutionStatus, "open">;
  resolutionExplanation: string;
  existingRequirementsSummary: string[];
  proposedFinalRequirementText: string;
  proposedIsHumanProvided: boolean;
  proposedIsExclusion: boolean;
  briefChanges: BriefDiffPreview[];
  deliverableChanges: DeliverableDiffPreview[];
  questionChanges: QuestionDiffPreview[];
  openDecisionsRemoved: string[];
  nextRequirements: Requirement[];
  nextBrief: ProjectBrief;
  nextEditedBriefFields: BriefFieldKey[];
  nextDeliverables: WorkspaceDeliverable[];
  nextQuestions: WorkspaceQuestion[];
  nextContradiction: WorkspaceContradictionItem;
}

const BRIEF_LABELS: Record<BriefFieldKey, string> = {
  projectOverview: "Project Overview",
  objective: "Project Objective",
  confirmedScope: "Confirmed Scope",
  functionalRequirements: "Functional Requirements",
  designRequirements: "Design Preferences",
  constraintsAndExclusions: "Constraints & Exclusions",
  timeline: "Timeline",
  responsibilities: "Responsibilities",
  contentOwnership: "Content Ownership",
  acceptanceCriteria: "Acceptance Criteria",
  openDecisions: "Open Decisions",
};

function isExclusionStatement(text: string): boolean {
  return /\b(?:do\s+not\s+(?:include|use|add|have|require)|don't\s+(?:include|use)|should\s+not\s+(?:be\s+included|have|require)|must\s+not\s+(?:be\s+used|include|use|have)|without\s+(?:creating\s+an\s+account|online\s+payments?|login|accounts?|payments?)|(?:^|\b)(?:no|neither)\s+[a-z0-9\s,&/-]{2,60}?\b(?:required|needed|included|wanted|login|accounts?|payments?|checkout|stripe|blog|reviews?|cart)|not\s+(?:required|needed|included|wanted|supported)|out\s+of\s+scope|exclude|excluded|omit|prohibit)\b/i.test(
    text
  );
}

function summarizeBriefFieldValue(value: string | string[]): string {
  if (Array.isArray(value)) {
    return value.length > 0 ? value.join("; ") : "None specified";
  }
  return value;
}

function normalizeText(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function extractRemovedScopeTokens(proposedText: string): string[] {
  const removed: string[] = [];
  const matches = proposedText.matchAll(
    /\b(?:remove|drop|exclude|without)\s+([a-z0-9\s,&/-]{3,60}?)(?:\s+pages?\b|[.;]|$)/gi
  );
  for (const m of matches) {
    const parts = (m[1] ?? "")
      .split(/\band\b|,/i)
      .map((s) => normalizeText(s))
      .filter((s) => s.length >= 4 && !/^(?:unrelated|approved|other|remaining)$/.test(s));
    removed.push(...parts);
  }
  return removed;
}

function buildConciseResolutionHeadline(
  fullText: string,
  fallbackTitle: string,
  maxLen = 110
): string {
  const cleaned = fullText
    .replace(/\s*All other unrelated approved requirements remain unchanged\.?/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return fallbackTitle;
  const firstSentence = cleaned.split(/(?<=[.!?])\s+/)[0] ?? cleaned;
  if (firstSentence.length <= maxLen) return firstSentence.replace(/[.]+$/, "");
  const slice = firstSentence.slice(0, maxLen);
  const lastSpace = slice.lastIndexOf(" ");
  return (lastSpace > 40 ? slice.slice(0, lastSpace) : slice).replace(/[,;:\s]+$/, "");
}

function buildConciseDeliverableTitle(
  fullText: string,
  conflict: WorkspaceContradictionItem,
  maxLen = 180
): string {
  const firstTwo = fullText
    .replace(/\s*All other unrelated approved requirements remain unchanged\.?/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!firstTwo) return conflict.title;
  if (firstTwo.length <= maxLen) return firstTwo;
  const slice = firstTwo.slice(0, maxLen);
  const lastSpace = slice.lastIndexOf(" ");
  return (lastSpace > 60 ? slice.slice(0, lastSpace) : slice).replace(/[,;:\s]+$/, "");
}

const NUMBER_WORDS_TO_DIGITS: Record<string, string> = {
  one: "1",
  two: "2",
  three: "3",
  four: "4",
  five: "5",
  six: "6",
  seven: "7",
  eight: "8",
  nine: "9",
  ten: "10",
};

function extractPageCountTokens(text: string): string[] {
  const nums: string[] = [];
  for (const m of text.matchAll(
    /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)[\s-]+pages?\b|\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)-page\b/gi
  )) {
    const raw = (m[1] ?? m[2] ?? "").toLowerCase();
    nums.push(NUMBER_WORDS_TO_DIGITS[raw] ?? raw);
  }
  return Array.from(new Set(nums));
}

function textMatchesConflictTopic(
  text: string,
  conflict: WorkspaceContradictionItem,
  otherQuotes: string[],
  extraRemovedPhrases: string[] = []
): boolean {
  const lower = normalizeText(text);
  for (const phrase of extraRemovedPhrases) {
    if (phrase.length >= 4 && lower.includes(phrase)) {
      return true;
    }
  }
  for (const q of otherQuotes) {
    const nq = normalizeText(q);
    if (
      nq.length >= 6 &&
      nq.length <= 160 &&
      (lower.includes(nq) || nq.includes(lower))
    ) {
      return true;
    }
  }
  switch (conflict.subtype) {
    case "deadline":
      return /\b(?:launch|deadline|december|dec|january|jan|february|feb|202\d|timeline|deliver(?:y|ed)?\s+date|go[\s-]live)\b/i.test(
        text
      ) && !/\b(?:design\s+draft|wireframes?|logo|copy|post[\s-]?launch\s+support)\b/i.test(text);
    case "budget":
      return /\b(?:budget|inr|rs|₹|lakh|usd|\$)\b/i.test(text);
    case "inclusion_exclusion":
    case "feature": {
      const titleLower = conflict.title.toLowerCase();
      const loginRegex =
        /\b(?:login|sign[\s-]?in|customer\s+account|user\s+account|accounts?|authentication)\b/i;
      const paymentRegex =
        /\b(?:payment|payments|stripe|paypal|checkout|razorpay)\b/i;
      const titleHasLogin = loginRegex.test(titleLower);
      const titleHasPayment = paymentRegex.test(titleLower);
      if (titleHasLogin && !titleHasPayment) {
        return loginRegex.test(text);
      }
      if (titleHasPayment && !titleHasLogin) {
        return paymentRegex.test(text);
      }
      const conflictLower = `${conflict.title} ${otherQuotes.join(" ")}`.toLowerCase();
      if (loginRegex.test(conflictLower) && loginRegex.test(text)) {
        return true;
      }
      if (paymentRegex.test(conflictLower) && paymentRegex.test(text)) {
        return true;
      }
      return /\b(?:blog|cart|review|search)\b/i.test(text);
    }
    case "numerical_constraint": {
      const conflictLower = `${conflict.title} ${otherQuotes.join(" ")}`.toLowerCase();
      if (/\bpage|pages\b/i.test(conflictLower)) {
        return (
          /\b(?:pages|website\s+pages|case\s+studies|our\s+team)\b/i.test(text) &&
          !/\b(?:enquiry\s+form|contact\s+form)\b/i.test(text)
        );
      }
      if (/\bscreen|screens\b/i.test(conflictLower)) {
        return /\bscreens?\b/i.test(text);
      }
      if (/\bproduct|products\b/i.test(conflictLower)) {
        return /\bproducts?\b/i.test(text);
      }
      return /\b(?:page|pages|screen|screens|product|products|user|users)\b/i.test(
        text
      );
    }
    case "platform":
      return /\b(?:android|ios|iphone|web\s+app|platform)\b/i.test(text);
    case "design":
      return /\b(?:dark|light|theme|color\s+scheme)\b/i.test(text);
    case "ownership":
      return /\b(?:content|copy|photo|image|ownership|developer\s+must|we\s+will\s+provide)\b/i.test(
        text
      );
    case "technical_constraint":
      return /\b(?:wordpress|shopify|react|flutter|webflow|postgres|mongodb)\b/i.test(
        text
      );
    default:
      return false;
  }
}

function mapSubtypeToRequirementCategory(
  conflict: WorkspaceContradictionItem,
  isExclusion: boolean
): Requirement["category"] {
  if (isExclusion) return "exclusions";
  switch (conflict.subtype) {
    case "deadline":
      return "timeline";
    case "budget":
      return "budget";
    case "ownership":
      return "content_ownership";
    case "design":
      return "design";
    case "technical_constraint":
    case "platform":
      return "constraints";
    case "numerical_constraint":
      return "scope";
    case "inclusion_exclusion":
    case "feature":
      return "features";
    default:
      return "scope";
  }
}

function cloneBrief(brief: ProjectBrief): ProjectBrief {
  return {
    projectOverview: brief.projectOverview,
    objective: brief.objective,
    confirmedScope: [...brief.confirmedScope],
    functionalRequirements: [...brief.functionalRequirements],
    designRequirements: [...brief.designRequirements],
    constraintsAndExclusions: [...brief.constraintsAndExclusions],
    timeline: brief.timeline,
    responsibilities: brief.responsibilities,
    contentOwnership: brief.contentOwnership,
    acceptanceCriteria: brief.acceptanceCriteria,
    openDecisions: [...brief.openDecisions],
  };
}

/**
 * Generates an editable contextual question from both conflicting statements
 * for optional inclusion in Client Questions & Phase 11 shareable sessions.
 */
export function buildContextualConflictQuestion(
  conflict: WorkspaceContradictionItem
): {
  requirementId: string;
  question: string;
  priority: ClarificationPriority;
  reason: string;
} {
  const priority: ClarificationPriority =
    conflict.severity === "critical" || conflict.severity === "high"
      ? "HIGH"
      : conflict.severity === "medium"
        ? "MEDIUM"
        : "LOW";

  const stmtA = conflict.evidence[0]?.evidenceQuote ?? "";
  const stmtB = conflict.evidence[1]?.evidenceQuote ?? "";
  const defaultQuestion =
    conflict.suggestedQuestion?.trim() ||
    (stmtA && stmtB
      ? `Please confirm which statement should apply: "${stmtA}" or "${stmtB}"?`
      : `Please clarify the requirement conflict regarding ${conflict.title.toLowerCase()}.`);

  return {
    requirementId: conflict.affectedSourceRequirementId ?? "manual",
    question: defaultQuestion.slice(0, 320),
    priority,
    reason: `Resolves conflict: ${conflict.title}`.slice(0, 400),
  };
}

/**
 * Finds approved client clarification answers relevant to this conflict either via
 * linked question ID, shared requirement ID, or semantic topic/keyword alignment.
 */
export function findApprovedClarificationsForConflict(
  conflict: WorkspaceContradictionItem,
  session: WorkspaceAnalysisSession
): ApprovedClarificationContext[] {
  const quoteA = conflict.evidence[0]?.evidenceQuote ?? "";
  const quoteB = conflict.evidence[1]?.evidenceQuote ?? "";

  const candidates = new Map<string, ApprovedClarificationContext>();
  for (const c of session.approvedClarifications ?? []) {
    if (c.answerText.trim()) {
      candidates.set(c.answerId || c.answerText.trim().toLowerCase(), c);
    }
  }

  for (const req of session.originalResult.requirements) {
    if (
      req.provenanceType === "clarification_answer" &&
      req.evidenceQuote &&
      req.evidenceQuote.trim().length > 0
    ) {
      const aid = req.sourceAnswerId ?? `req-ans-${req.id}`;
      if (!candidates.has(aid)) {
        candidates.set(aid, {
          answerId: aid,
          stableQuestionId: null,
          targetSourceRequirementId: req.id,
          questionText: req.title,
          answerText: req.evidenceQuote.trim(),
          approvedAt: req.approvedAt ?? null,
        });
      }
    }
  }

  const matched: Array<{ score: number; item: ApprovedClarificationContext }> = [];
  for (const item of candidates.values()) {
    let score = 0;
    if (
      conflict.linkedQuestionId &&
      item.stableQuestionId &&
      item.stableQuestionId === conflict.linkedQuestionId
    ) {
      score += 100;
    }
    if (
      item.targetSourceRequirementId &&
      (item.targetSourceRequirementId === conflict.affectedSourceRequirementId ||
        conflict.evidence.some(
          (e) => e.relevantSourceRequirementId === item.targetSourceRequirementId
        ))
    ) {
      score += 50;
    }
    if (
      textMatchesConflictTopic(item.answerText, conflict, [quoteA, quoteB]) ||
      textMatchesConflictTopic(item.questionText, conflict, [quoteA, quoteB])
    ) {
      score += 20;
    }
    if (score > 0) {
      matched.push({ score, item });
    }
  }

  return matched.sort((a, b) => b.score - a.score).map((m) => m.item);
}

/**
 * Checks whether a candidate conflict resolution statement contradicts an
 * already-approved client clarification answer.
 */
export function doesResolutionContradictClarification(
  proposedText: string,
  approvedAnswerText: string,
  conflict: WorkspaceContradictionItem
): string | null {
  const cleanProposed = proposedText.trim();
  const cleanApproved = approvedAnswerText.trim();
  if (!cleanProposed || !cleanApproved) return null;
  if (normalizeText(cleanProposed) === normalizeText(cleanApproved)) return null;

  const sProp = { text: cleanProposed, start: 0, end: cleanProposed.length };
  const sApp = { text: cleanApproved, start: 0, end: cleanApproved.length };

  if (conflict.subtype === "deadline") {
    const d1 = extractDeadlineClaims(sProp)[0];
    const d2 = extractDeadlineClaims(sApp)[0];
    if (d1 && d2 && d1.isoDate !== d2.isoDate) {
      return `Chosen delivery date (${d1.displayLabel}) differs from approved client answer (${d2.displayLabel}).`;
    }
  }

  if (conflict.subtype === "budget") {
    const b1 = extractBudgetClaims(sProp)[0];
    const b2 = extractBudgetClaims(sApp)[0];
    if (b1 && b2 && b1.currency === b2.currency && Math.abs(b1.amount - b2.amount) >= 0.01) {
      return `Chosen budget differs from the approved client budget answer ("${cleanApproved}").`;
    }
  }

  if (conflict.subtype === "numerical_constraint") {
    const n1 = extractNumericCountClaims(sProp)[0];
    const n2 = extractNumericCountClaims(sApp)[0];
    if (n1 && n2 && n1.unit === n2.unit && n1.value !== n2.value) {
      return `Chosen count (${n1.value} ${n1.unit}) contradicts approved client answer (${n2.value} ${n2.unit}).`;
    }
  }

  const f1 = extractFeaturePolarityClaims(sProp);
  const f2 = extractFeaturePolarityClaims(sApp);
  for (const a of f1) {
    const opp = f2.find((b) => b.topic === a.topic && b.polarity !== a.polarity);
    if (opp) {
      return `This decision contradicts the approved client clarification regarding ${opp.displayTitle}.`;
    }
  }

  const t1 = extractTechStackClaims(sProp);
  const t2 = extractTechStackClaims(sApp);
  for (const a of t1) {
    const opp = t2.find(
      (b) => b.technology === a.technology && b.polarity !== a.polarity
    );
    if (opp) {
      return `This decision contradicts the approved client answer regarding ${opp.technology}.`;
    }
  }

  const p1 = extractPlatformClaims(sProp);
  const p2 = extractPlatformClaims(sApp);
  for (const a of p1) {
    if (
      p2.some(
        (b) =>
          (a.platform === b.platform && a.polarity !== b.polarity) ||
          (a.polarity === "exclusive_only" && b.platform !== a.platform && b.polarity !== "exclude") ||
          (b.polarity === "exclusive_only" && a.platform !== b.platform && a.polarity !== "exclude")
      )
    ) {
      return `This platform choice contradicts the approved client clarification ("${cleanApproved}").`;
    }
  }

  const th1 = extractDesignThemeClaims(sProp)[0];
  const th2 = extractDesignThemeClaims(sApp)[0];
  if (th1 && th2 && th1.theme !== th2.theme) {
    return `Chosen visual theme (${th1.theme}) conflicts with approved client answer (${th2.theme}).`;
  }

  const o1 = extractOwnershipClaims(sProp)[0];
  const o2 = extractOwnershipClaims(sApp)[0];
  if (o1 && o2 && o1.asset === o2.asset && o1.owner !== o2.owner) {
    return `Chosen content responsibility (${o1.owner}) conflicts with approved client answer (${o2.owner}).`;
  }

  return null;
}

function mergeTimelineMilestonesPreservingOthers(
  existingTimeline: string,
  resolvedLaunchSentence: string
): string {
  const cleanResolved = resolvedLaunchSentence.trim().replace(/[.]+$/, "");
  if (!existingTimeline || /^to be confirmed/i.test(existingTimeline.trim())) {
    return `${cleanResolved}.`;
  }
  const sentences = existingTimeline
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const resolvedIsLaunch =
    /\b(?:launch|go[\s-]live|website\s+(?:must\s+be\s+|be\s+)?live|site\s+(?:must\s+be\s+|be\s+)?live|live\s+by|website\s+launch|full\s+website|release)\b/i.test(
      cleanResolved
    );
  if (!resolvedIsLaunch) {
    return cleanResolved;
  }
  const preservedNonLaunch = sentences.filter((s) => {
    const isOtherMilestone =
      /\b(?:logo|copy|website\s+copy|written\s+copy|marketing\s+team|brand\s+guidelines|service\s+descriptions|employee\s+photographs|design\s+draft|wireframes?|mockups?|final\s+testing|five\s+days\s+reserved|uat|testing\s+before|post[\s-]?launch|support)\b/i.test(
        s
      );
    if (isOtherMilestone) return true;
    const isSupersededLaunch =
      /\b(?:launch|go[\s-]live|website\s+(?:must\s+be\s+|be\s+)?live|site\s+(?:must\s+be\s+|be\s+)?live|live\s+by|deliver\s+full|website\s+launch)\b/i.test(
        s
      );
    return !isSupersededLaunch;
  });
  const alreadyHasResolved = preservedNonLaunch.some(
    (s) => normalizeText(s) === normalizeText(cleanResolved)
  );
  const combined = alreadyHasResolved
    ? preservedNonLaunch
    : [...preservedNonLaunch, `${cleanResolved}.`];
  return combined
    .map((s) => (/[.!?]$/.test(s) ? s : `${s}.`))
    .join(" ")
    .slice(0, 580);
}

/**
 * Computes a full deterministic Before/After preview and complete synchronized
 * workspace/DB transition for any human conflict resolution decision without mutating inputs.
 */
export function buildConflictResolutionPreview(options: {
  conflict: WorkspaceContradictionItem;
  action: ResolvableConflictAction;
  customRequirementText?: string;
  resolutionExplanation?: string;
  session: WorkspaceAnalysisSession;
  resolvedAtIso?: string;
}): ConflictResolutionPreview {
  const {
    conflict,
    action,
    customRequirementText = "",
    resolutionExplanation = "",
    session,
    resolvedAtIso = new Date().toISOString(),
  } = options;

  const stmtA =
    conflict.evidence.find((e) => e.role === "earlier") ?? conflict.evidence[0];
  const stmtB =
    conflict.evidence.find((e) => e.role === "later") ?? conflict.evidence[1];
  const quoteA = stmtA?.evidenceQuote ?? "";
  const quoteB = stmtB?.evidenceQuote ?? "";

  const isDismiss = action === "dismiss_false_positive";
  const targetStatus: Exclude<ContradictionResolutionStatus, "open"> = isDismiss
    ? "dismissed"
    : "resolved";

  const existingMatchingReqs = session.originalResult.requirements.filter(
    (r) =>
      isRequirementCompatibleWithConflict(r, conflict) &&
      (r.id === conflict.affectedSourceRequirementId ||
        conflict.evidence.some((e) => e.relevantSourceRequirementId === r.id) ||
        textMatchesConflictTopic(`${r.title} ${r.description}`, conflict, [
          quoteA,
          quoteB,
        ]))
  );

  const existingRequirementsSummary =
    existingMatchingReqs.length > 0
      ? existingMatchingReqs.map((r) => `${r.title} [${r.status}]`)
      : [quoteA ? `Original statement: "${quoteA}"` : conflict.title];

  if (isDismiss) {
    const cleanReason =
      resolutionExplanation.trim() ||
      "Dismissed after human review as non-conflicting.";
    const nextContradiction: WorkspaceContradictionItem = {
      ...conflict,
      resolutionStatus: "dismissed",
      resolutionAction: "dismiss_false_positive",
      resolutionExplanation: cleanReason,
      resolutionValue: {
        subtype: conflict.subtype,
        impactSummary: conflict.impactSummary,
        severityReason: conflict.severityReason,
        suggestedQuestion: conflict.suggestedQuestion,
        dismissedScopeUnchanged: true,
      },
      resolvedAt: resolvedAtIso,
    };

    return {
      conflictId: conflict.id,
      action,
      targetStatus: "dismissed",
      resolutionExplanation: cleanReason,
      existingRequirementsSummary,
      proposedFinalRequirementText:
        "No project requirement changes — existing scope remains preserved.",
      proposedIsHumanProvided: false,
      proposedIsExclusion: false,
      briefChanges: [],
      deliverableChanges: [],
      questionChanges: [],
      openDecisionsRemoved: [],
      nextRequirements: session.originalResult.requirements,
      nextBrief: cloneBrief(session.briefState.draft),
      nextEditedBriefFields: [...session.briefState.editedFields],
      nextDeliverables: session.deliverables,
      nextQuestions: session.questions,
      nextContradiction,
    };
  }

  const matchedClarifications =
    action === "accept_revised"
      ? findApprovedClarificationsForConflict(conflict, session)
      : [];
  const matchedClarification = matchedClarifications[0] ?? null;

  const chosenEvidence = action === "accept_earlier" ? stmtA : action === "accept_later" ? stmtB : null;
  const usesVerifiedClientAnswer =
    action === "accept_revised" &&
    Boolean(matchedClarification) &&
    (!customRequirementText.trim() ||
      normalizeText(customRequirementText) ===
        normalizeText(matchedClarification!.answerText));
  const isHumanProvided =
    action === "manual_clarified" ||
    (action === "accept_revised" && !usesVerifiedClientAnswer);

  const proposedFinalText =
    action === "accept_revised"
      ? customRequirementText.trim() ||
        matchedClarification?.answerText ||
        `Confirmed decision for ${conflict.title}`
      : isHumanProvided
        ? customRequirementText.trim() ||
          `Confirmed decision for ${conflict.title}`
        : chosenEvidence?.evidenceQuote ??
          (action === "accept_earlier" ? quoteA : quoteB);

  const cleanExplanation =
    resolutionExplanation.trim() ||
    (action === "accept_earlier"
      ? `Engineer confirmed original statement (A): "${proposedFinalText}".`
      : action === "accept_later"
        ? `Engineer confirmed updated statement (B): "${proposedFinalText}".`
        : action === "accept_revised"
          ? `Engineer approved revised client resolution: "${proposedFinalText}".`
          : `Human resolution entered by engineer: "${proposedFinalText}".`);

  const proposedIsExclusion = isExclusionStatement(proposedFinalText);
  const matchedExistingCategory = existingMatchingReqs[0]?.category;
  const resolvedCategory =
    conflict.subtype === "numerical_constraint" &&
    matchedExistingCategory === "pages"
      ? "pages"
      : mapSubtypeToRequirementCategory(conflict, proposedIsExclusion);

  // 1. Update requirements atomically without overwriting unrelated category requirements
  const resolvedReqId =
    existingMatchingReqs[0]?.id ??
    `resolved-${conflict.dedupeKey.slice(0, 32)}`;

  const nextRequirements = [...session.originalResult.requirements];
  const opposingIds = new Set(
    existingMatchingReqs
      .filter((r) => {
        if (r.id === resolvedReqId) return false;
        const normQuote = normalizeText(r.evidenceQuote ?? r.description);
        if (action === "accept_earlier" && quoteB && normQuote.includes(normalizeText(quoteB))) {
          return true;
        }
        if (action === "accept_later" && quoteA && normQuote.includes(normalizeText(quoteA))) {
          return true;
        }
        return false;
      })
      .map((r) => r.id)
  );

  const filteredReqs = nextRequirements.filter((r) => !opposingIds.has(r.id));
  const targetIdx = filteredReqs.findIndex((r) => r.id === resolvedReqId);

  const extraRemovedPhrases = extractRemovedScopeTokens(proposedFinalText);
  const resolvedHeadline = buildConciseResolutionHeadline(
    proposedFinalText,
    conflict.title
  );

  const resolvedTitle = isHumanProvided
    ? resolvedHeadline
    : proposedIsExclusion
      ? /^exclud/i.test(existingMatchingReqs[0]?.title ?? "")
        ? existingMatchingReqs[0]!.title
        : `Exclude ${conflict.title
            .replace(/^Conflicting\s+/i, "")
            .replace(/\s+scope$/i, "")
            .replace(/^[A-Z]/, (ch) => ch.toLowerCase())}`.slice(0, 140)
      : conflict.subtype === "deadline"
        ? `Target delivery: ${resolvedHeadline}`.slice(0, 140)
        : conflict.subtype === "budget"
          ? `Approved budget: ${resolvedHeadline}`.slice(0, 140)
          : resolvedHeadline;

  const isCompoundMultiTopicExclusion =
    proposedIsExclusion &&
    !isHumanProvided &&
    /\b(?:login|accounts?|authentication)\b/i.test(proposedFinalText) &&
    /\b(?:payment|stripe|paypal|checkout)\b/i.test(proposedFinalText);
  const atomicExclusionText = isCompoundMultiTopicExclusion
    ? resolvedTitle
    : proposedFinalText;

  const canAttachClientMsgEvidence =
    !isHumanProvided &&
    chosenEvidence?.sourceType === "client_message" &&
    typeof chosenEvidence.evidenceStart === "number" &&
    typeof chosenEvidence.evidenceEnd === "number";

  const canAttachAnswerEvidence =
    (chosenEvidence?.sourceType === "clarification_answer" &&
      Boolean(chosenEvidence.answerId)) ||
    (usesVerifiedClientAnswer &&
      Boolean(matchedClarification?.answerId) &&
      /^[0-9a-f-]{36}$/i.test(matchedClarification!.answerId));

  const timelineMergedText =
    conflict.subtype === "deadline" && !isHumanProvided
      ? mergeTimelineMilestonesPreservingOthers(
          session.briefState.draft.timeline,
          proposedFinalText
        )
      : proposedFinalText;

  const resolvedRequirement: Requirement = {
    id: resolvedReqId,
    category: resolvedCategory,
    title: resolvedTitle,
    description:
      conflict.subtype === "deadline" && timelineMergedText !== proposedFinalText
        ? timelineMergedText
        : isCompoundMultiTopicExclusion
          ? `${atomicExclusionText} (verified from client clarification).`
          : usesVerifiedClientAnswer
            ? `Agreed requirement from approved client clarification: ${proposedFinalText}`
            : isHumanProvided
              ? `${proposedFinalText} (Human engineer resolution)`
              : `Agreed requirement following conflict review: ${proposedFinalText}`,
    status: "confirmed",
    evidenceQuote: isHumanProvided
      ? proposedFinalText.slice(0, 1000)
      : usesVerifiedClientAnswer
        ? proposedFinalText.slice(0, 1000)
        : chosenEvidence?.evidenceQuote ?? proposedFinalText.slice(0, 1000),
    evidenceStart: canAttachClientMsgEvidence
      ? chosenEvidence!.evidenceStart
      : null,
    evidenceEnd: canAttachClientMsgEvidence ? chosenEvidence!.evidenceEnd : null,
    verificationStatus: "verified",
    explanation: cleanExplanation.slice(0, 600),
    provenanceType: isHumanProvided
      ? "human_edit"
      : canAttachAnswerEvidence || usesVerifiedClientAnswer
        ? "clarification_answer"
        : chosenEvidence?.sourceSequence && chosenEvidence.sourceSequence > 1
          ? "client_message"
          : "original_request",
    sourceAnswerId:
      chosenEvidence?.sourceType === "clarification_answer"
        ? chosenEvidence.answerId
        : usesVerifiedClientAnswer &&
            matchedClarification &&
            /^[0-9a-f-]{36}$/i.test(matchedClarification.answerId)
          ? matchedClarification.answerId
          : null,
    sourceMessageId: canAttachClientMsgEvidence ? chosenEvidence!.messageId : null,
    approvedAt: resolvedAtIso,
    evidenceReferences:
      canAttachClientMsgEvidence && chosenEvidence?.messageId
        ? [
            {
              messageId: chosenEvidence.messageId,
              messageSequence: chosenEvidence.sourceSequence ?? undefined,
              messageLabel: chosenEvidence.sourceLabel,
              evidenceQuote: chosenEvidence.evidenceQuote,
              evidenceStart: chosenEvidence.evidenceStart!,
              evidenceEnd: chosenEvidence.evidenceEnd!,
            },
          ]
        : undefined,
  };

  if (targetIdx >= 0) {
    filteredReqs[targetIdx] = resolvedRequirement;
  } else {
    filteredReqs.push(resolvedRequirement);
  }

  // 2. Update affected Project Brief fields while preserving unrelated human edits
  const prevBrief = session.briefState.draft;
  const nextBrief = cloneBrief(prevBrief);
  const editedSet = new Set<BriefFieldKey>(session.briefState.editedFields);

  const rejectedQuotes =
    action === "accept_earlier"
      ? [quoteB].filter(Boolean)
      : action === "accept_later"
        ? [quoteA].filter(Boolean)
        : [quoteA, quoteB].filter(Boolean);

  if (conflict.subtype === "deadline") {
    nextBrief.timeline = isHumanProvided
      ? `${mergeTimelineMilestonesPreservingOthers(
          prevBrief.timeline,
          proposedFinalText
        ).slice(0, 520)} (Human resolution)`
      : mergeTimelineMilestonesPreservingOthers(
          prevBrief.timeline,
          proposedFinalText
        );
  } else if (conflict.subtype === "ownership") {
    nextBrief.contentOwnership = isHumanProvided
      ? `${proposedFinalText.slice(0, 550)} (Human resolution)`
      : proposedFinalText.slice(0, 550);
    if (!editedSet.has("responsibilities")) {
      nextBrief.responsibilities = nextBrief.contentOwnership;
    }
  } else if (
    conflict.subtype === "budget" ||
    conflict.subtype === "technical_constraint" ||
    conflict.subtype === "platform" ||
    proposedIsExclusion
  ) {
    const cleanedConstraints = nextBrief.constraintsAndExclusions.filter(
      (item) =>
        !textMatchesConflictTopic(
          item,
          conflict,
          rejectedQuotes,
          extraRemovedPhrases
        )
    );
    const labelPrefix =
      proposedIsExclusion && isHumanProvided
        ? "Human exclusion decision: "
        : isHumanProvided
          ? "Human resolution: "
          : "";
    cleanedConstraints.push(
      `${labelPrefix}${proposedIsExclusion ? atomicExclusionText : proposedFinalText}`.slice(
        0,
        500
      )
    );
    nextBrief.constraintsAndExclusions = cleanedConstraints;
  }

  if (conflict.subtype === "design") {
    nextBrief.designRequirements = [
      ...nextBrief.designRequirements.filter(
        (d) =>
          d.toLowerCase() !== "to be confirmed" &&
          !textMatchesConflictTopic(
            d,
            conflict,
            rejectedQuotes,
            extraRemovedPhrases
          )
      ),
      `${isHumanProvided ? "Human design decision: " : ""}${proposedFinalText}`.slice(
        0,
        500
      ),
    ];
  }

  if (
    !proposedIsExclusion &&
    (conflict.subtype === "feature" ||
      conflict.subtype === "numerical_constraint" ||
      conflict.subtype === "inclusion_exclusion")
  ) {
    const cleanScopeEntry = proposedFinalText
      .replace(/\s*All other unrelated approved requirements remain unchanged\.?/gi, "")
      .trim()
      .slice(0, 500);
    nextBrief.confirmedScope = [
      ...nextBrief.confirmedScope.filter(
        (item) =>
          item.toLowerCase() !== "to be confirmed" &&
          !textMatchesConflictTopic(
            item,
            conflict,
            rejectedQuotes,
            extraRemovedPhrases
          )
      ),
      cleanScopeEntry || proposedFinalText.slice(0, 500),
    ];
    const functionalClauses = extractFunctionalClausesFromScopeText(proposedFinalText);
    const isPageOnlyNumerical =
      conflict.subtype === "numerical_constraint" &&
      /\bpages?\b/i.test(`${conflict.title} ${proposedFinalText}`) &&
      functionalClauses.length === 0 &&
      !/\b(?:enquiry\s+form|contact\s+form|form|login|payment|search|cart|checkout|api|integration|email\s+delivery)\b/i.test(
        `${conflict.title} ${proposedFinalText}`
      );
    if (!isPageOnlyNumerical) {
      const additions =
        conflict.subtype === "numerical_constraint" && functionalClauses.length > 0
          ? functionalClauses
          : [cleanScopeEntry || proposedFinalText.slice(0, 500)];
      const filteredFunc = nextBrief.functionalRequirements.filter(
        (item) =>
          item.toLowerCase() !== "to be confirmed" &&
          !textMatchesConflictTopic(
            item,
            conflict,
            rejectedQuotes,
            extraRemovedPhrases
          )
      );
      for (const add of additions) {
        if (!filteredFunc.some((f) => normalizeText(f).includes(normalizeText(add)))) {
          filteredFunc.push(add);
        }
      }
      nextBrief.functionalRequirements = filteredFunc;
    }
  } else if (proposedIsExclusion) {
    nextBrief.confirmedScope = nextBrief.confirmedScope.filter(
      (item) =>
        !textMatchesConflictTopic(
          item,
          conflict,
          rejectedQuotes,
          extraRemovedPhrases
        )
    );
    nextBrief.functionalRequirements = nextBrief.functionalRequirements.filter(
      (item) =>
        !textMatchesConflictTopic(
          item,
          conflict,
          rejectedQuotes,
          extraRemovedPhrases
        )
    );
  }

  // Reconcile dependent Acceptance Criteria count references when pages change
  if (
    conflict.subtype === "numerical_constraint" &&
    /\bpages?\b/i.test(`${conflict.title} ${proposedFinalText}`) &&
    !editedSet.has("acceptanceCriteria") &&
    nextBrief.acceptanceCriteria &&
    nextBrief.acceptanceCriteria.toLowerCase() !== "to be confirmed"
  ) {
    const newCounts = extractPageCountTokens(proposedFinalText);
    const oldCounts = extractPageCountTokens(`${quoteA} ${quoteB}`).filter(
      (c) => !newCounts.includes(c)
    );
    if (newCounts.length === 1 && oldCounts.length > 0) {
      nextBrief.acceptanceCriteria = reconcilePageCountInAcceptanceText(
        nextBrief.acceptanceCriteria,
        newCounts[0]!,
        oldCounts,
        extraRemovedPhrases
      );
      for (let idx = 0; idx < filteredReqs.length; idx += 1) {
        const reqItem = filteredReqs[idx]!;
        if (reqItem.category !== "acceptance_criteria") continue;
        const updatedDesc = reconcilePageCountInAcceptanceText(
          reqItem.description,
          newCounts[0]!,
          oldCounts,
          extraRemovedPhrases
        );
        if (updatedDesc !== reqItem.description) {
          filteredReqs[idx] = {
            ...reqItem,
            description: updatedDesc,
          };
        }
      }
    } else {
      nextBrief.acceptanceCriteria = syncResolvedPageCountAcrossAcceptance(
        nextBrief.acceptanceCriteria,
        filteredReqs,
        [
          {
            ...conflict,
            resolutionStatus: "resolved",
            resolutionValue: {
              subtype: conflict.subtype,
              impactSummary: conflict.impactSummary,
              severityReason: conflict.severityReason,
              suggestedQuestion: conflict.suggestedQuestion,
              finalRequirementText: proposedFinalText,
              humanProvided: isHumanProvided,
              isExclusion: proposedIsExclusion,
              affectedRequirementId: resolvedReqId,
            },
          },
        ],
        extraRemovedPhrases
      );
    }
  }

  const openDecisionsRemoved: string[] = [];
  nextBrief.openDecisions = nextBrief.openDecisions.filter((decision) => {
    const matches = textMatchesConflictTopic(
      decision,
      conflict,
      [quoteA, quoteB],
      extraRemovedPhrases
    );
    if (matches) openDecisionsRemoved.push(decision);
    return !matches;
  });

  if (!editedSet.has("projectOverview")) {
    const remainingOpen = (session.originalResult.contradictions ?? []).filter(
      (c) => c.id !== conflict.id && c.resolutionStatus === "open"
    );
    const remainingDisputedIds = new Set(
      remainingOpen
        .map((c) => c.affectedSourceRequirementId)
        .filter((id): id is string => Boolean(id))
    );
    nextBrief.projectOverview = buildCurrentProjectOverview({
      projectTitle: session.originalResult.projectTitle,
      requirements: filteredReqs,
      disputedIds: remainingDisputedIds,
      openConflictCount: remainingOpen.length,
    });
  }

  const briefChanges: BriefDiffPreview[] = [];
  (Object.keys(BRIEF_LABELS) as BriefFieldKey[]).forEach((field) => {
    const before = summarizeBriefFieldValue(prevBrief[field]);
    const after = summarizeBriefFieldValue(nextBrief[field]);
    if (before !== after) {
      briefChanges.push({
        field,
        label: BRIEF_LABELS[field],
        before,
        after,
      });
    }
  });

  // 3. Synchronize deliverables while preserving completed / unrelated items
  const nextDeliverables: WorkspaceDeliverable[] = [];
  const deliverableChanges: DeliverableDiffPreview[] = [];

  const otherProtectedReqIds = new Set(
    filteredReqs
      .filter((r) => r.id !== resolvedReqId && !opposingIds.has(r.id))
      .map((r) => r.id)
  );

  for (const d of session.deliverables) {
    const matchesTopic =
      !otherProtectedReqIds.has(d.requirementId) &&
      textMatchesConflictTopic(
        d.title,
        conflict,
        [quoteA, quoteB],
        extraRemovedPhrases
      );
    const relatesToConflict =
      d.requirementId === resolvedReqId ||
      (opposingIds.has(d.requirementId) &&
        (conflict.subtype !== "numerical_constraint" || matchesTopic)) ||
      matchesTopic;

    if (!relatesToConflict) {
      nextDeliverables.push(d);
      continue;
    }

    if (proposedIsExclusion && d.source === "ai" && !d.isCompleted) {
      deliverableChanges.push({
        action: "remove",
        title: d.title,
      });
      continue;
    }

    if (
      !proposedIsExclusion &&
      d.source === "ai" &&
      (conflict.subtype === "numerical_constraint" ||
        conflict.subtype === "inclusion_exclusion" ||
        conflict.subtype === "feature")
    ) {
      const cleanedTitleBase =
        conflict.subtype === "numerical_constraint"
          ? proposedFinalText
              .replace(/\s*All other unrelated approved requirements remain unchanged\.?/gi, "")
              .replace(/\s*(?:Remove|Drop)\s+[^.]+pages\.?/gi, "")
              .replace(/\s*Retain\s+(?:the\s+)?contact\s+(?:page\s+)?enquiry\s+form[^.]*\.?/gi, "")
              .trim() || proposedFinalText
          : proposedFinalText;
      const updatedTitle = buildConciseDeliverableTitle(
        cleanedTitleBase,
        conflict,
        240
      );
      nextDeliverables.push({
        ...d,
        requirementId: resolvedReqId,
        title: updatedTitle,
      });
      deliverableChanges.push({
        action: "update",
        title: d.title,
        afterTitle: updatedTitle,
      });
      continue;
    }

    nextDeliverables.push(d);
    deliverableChanges.push({ action: "keep", title: d.title });
  }

  if (
    !proposedIsExclusion &&
    (conflict.subtype === "inclusion_exclusion" ||
      conflict.subtype === "feature" ||
      conflict.subtype === "numerical_constraint" ||
      conflict.subtype === "platform") &&
    !nextDeliverables.some((d) => d.requirementId === resolvedReqId)
  ) {
    const cleanedTitleBase =
      conflict.subtype === "numerical_constraint"
        ? proposedFinalText
            .replace(/\s*All other unrelated approved requirements remain unchanged\.?/gi, "")
            .replace(/\s*(?:Remove|Drop)\s+[^.]+pages\.?/gi, "")
            .replace(/\s*Retain\s+(?:the\s+)?contact\s+(?:page\s+)?enquiry\s+form[^.]*\.?/gi, "")
            .trim() || proposedFinalText
        : proposedFinalText;
    const newDelivTitle = buildConciseDeliverableTitle(
      cleanedTitleBase,
      conflict,
      240
    );
    nextDeliverables.push({
      id: `deliv-${resolvedReqId}`,
      requirementId: resolvedReqId,
      title: newDelivTitle,
      isCompleted: false,
      source: isHumanProvided ? "manual" : "ai",
      isEdited: isHumanProvided,
    });
    deliverableChanges.push({
      action: "add",
      title: newDelivTitle,
    });
  }

  if (!proposedIsExclusion) {
    for (const clause of extractFunctionalClausesFromScopeText(proposedFinalText)) {
      const normClause = normalizeText(clause);
      if (
        normClause &&
        !nextDeliverables.some((d) => normalizeText(d.title).includes(normClause))
      ) {
        nextDeliverables.push({
          id: `deliv-func-${nextDeliverables.length + 1}`,
          requirementId: resolvedReqId,
          title: clause,
          isCompleted: false,
          source: isHumanProvided ? "manual" : "ai",
          isEdited: false,
        });
        deliverableChanges.push({ action: "add", title: clause });
      }
    }
  }

  const consolidatedDeliverables = normalizeAndConsolidateDeliverables(
    nextDeliverables,
    filteredReqs
  );

  // 4. Synchronize questions (resolve matching conflict/linked questions; preserve unrelated manual questions)
  const nextQuestions: WorkspaceQuestion[] = [];
  const questionChanges: QuestionDiffPreview[] = [];
  for (const q of session.questions) {
    const isLinkedQuestion = Boolean(
      conflict.linkedQuestionId &&
        (q.id === conflict.linkedQuestionId ||
          q.stableQuestionId === conflict.linkedQuestionId)
    );
    const matchesConflict =
      isLinkedQuestion ||
      (textMatchesConflictTopic(q.question, conflict, [quoteA, quoteB]) &&
        q.source === "ai" &&
        !q.isEdited);

    if (matchesConflict) {
      questionChanges.push({ action: "remove", question: q.question });
      continue;
    }
    nextQuestions.push(q);
  }

  const nextContradiction: WorkspaceContradictionItem = {
    ...conflict,
    affectedSourceRequirementId: resolvedReqId,
    resolutionStatus: targetStatus,
    resolutionAction: action,
    resolutionExplanation: cleanExplanation,
    resolutionValue: {
      subtype: conflict.subtype,
      impactSummary: conflict.impactSummary,
      severityReason: conflict.severityReason,
      suggestedQuestion: conflict.suggestedQuestion,
      finalRequirementText: proposedFinalText,
      humanProvided: isHumanProvided,
      isExclusion: proposedIsExclusion,
      affectedRequirementId: resolvedReqId,
    },
    resolvedAt: resolvedAtIso,
  };

  return {
    conflictId: conflict.id,
    action,
    targetStatus,
    resolutionExplanation: cleanExplanation,
    existingRequirementsSummary,
    proposedFinalRequirementText: proposedFinalText,
    proposedIsHumanProvided: isHumanProvided,
    proposedIsExclusion,
    briefChanges,
    deliverableChanges,
    questionChanges,
    openDecisionsRemoved,
    nextRequirements: filteredReqs,
    nextBrief,
    nextEditedBriefFields: Array.from(editedSet),
    nextDeliverables: consolidatedDeliverables,
    nextQuestions,
    nextContradiction,
  };
}

export function applyConflictResolutionToSession(
  session: WorkspaceAnalysisSession,
  preview: ConflictResolutionPreview
): WorkspaceAnalysisSession {
  const nextContradictions = (session.originalResult.contradictions ?? []).map(
    (c) => (c.id === preview.conflictId ? preview.nextContradiction : c)
  );
  const nextCounts = computeSummaryCounts(preview.nextRequirements);
  const nextSummary = buildVerifiedProjectSummary(
    session.originalResult.projectTitle,
    preview.nextRequirements
  );
  const remainingOpen = nextContradictions.filter(
    (c) => c.resolutionStatus === "open"
  ).length;

  const baseWarnings = session.originalResult.analysisWarnings.filter(
    (w) => !w.includes("conflicting requirement(s) detected")
  );
  if (remainingOpen > 0) {
    baseWarnings.push(
      `${remainingOpen} conflicting requirement(s) detected and awaiting human review in the Conflicts tab.`
    );
  }

  return {
    ...session,
    originalResult: {
      ...session.originalResult,
      projectSummary: nextSummary,
      summaryCounts: nextCounts,
      requirements: preview.nextRequirements,
      contradictions: nextContradictions,
      analysisWarnings: baseWarnings,
    },
    briefState: {
      draft: preview.nextBrief,
      editedFields: preview.nextEditedBriefFields,
    },
    deliverables: preview.nextDeliverables,
    questions: preview.nextQuestions,
  };
}
