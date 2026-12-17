import { createHash } from "node:crypto";
import { matchEvidenceQuote } from "@/lib/verification/evidence-matcher";
import { isRequirementCompatibleWithConflict } from "@/lib/verification/conflict-requirement-match";
import {
  extractBudgetClaims,
  extractClauseContext,
  extractDeadlineClaims,
  extractDesignThemeClaims,
  extractFeaturePolarityClaims,
  extractNumericCountClaims,
  extractOwnershipClaims,
  extractPlatformClaims,
  extractTechStackClaims,
  splitClausesWithOffsets,
  type ClauseSlice,
} from "@/lib/verification/contradiction-normalizers";
import type { ClientMessageItem, Requirement } from "@/types/analysis";
import type {
  ConflictDetectionStatus,
  ContradictionCategory,
  ContradictionEvidenceRef,
  ContradictionSeverity,
  ContradictionSubtype,
  RawModelContradictionCandidate,
  RequirementContradictionRecord,
  WorkspaceContradictionItem,
} from "@/types/contradiction";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface DetectContradictionsOptions {
  messages: ClientMessageItem[];
  requirements: Requirement[];
  rawCandidates?: RawModelContradictionCandidate[];
  semanticAnalysisFailed?: boolean;
  existingContradictions?: WorkspaceContradictionItem[];
}

export interface DetectContradictionsOutput {
  contradictions: WorkspaceContradictionItem[];
  status: ConflictDetectionStatus;
  rejectedAiCandidates: number;
  warnings: string[];
}

interface PositionedClaim {
  sourceType: "client_message" | "clarification_answer";
  messageId: string | null;
  answerId: string | null;
  sourceSequence: number | null;
  sourceLabel: string;
  relevantSourceRequirementId: string | null;
  quote: string;
  start: number | null;
  end: number | null;
}

function stableHash(input: string): string {
  return createHash("sha256").update(input).digest("hex").slice(0, 14);
}

function makeDedupeKey(
  category: ContradictionCategory,
  subtype: ContradictionSubtype,
  topicKey: string,
  evA: { sourceSequence: number | null; quote: string },
  evB: { sourceSequence: number | null; quote: string }
): string {
  const pair = [
    `${evA.sourceSequence ?? 0}:${evA.quote.trim().toLowerCase()}`,
    `${evB.sourceSequence ?? 0}:${evB.quote.trim().toLowerCase()}`,
  ].sort();
  const slug = topicKey
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `v1-${category}-${subtype}-${slug || "conflict"}-${stableHash(pair.join("|"))}`.slice(
    0,
    160
  );
}

function orderEarlierLater(
  a: PositionedClaim,
  b: PositionedClaim
): [PositionedClaim, PositionedClaim] {
  if (a.sourceType === "clarification_answer" && b.sourceType === "client_message") {
    return [a, b];
  }
  if (b.sourceType === "clarification_answer" && a.sourceType === "client_message") {
    return [b, a];
  }
  const seqA = a.sourceSequence ?? 0;
  const seqB = b.sourceSequence ?? 0;
  if (seqA !== seqB) return seqA < seqB ? [a, b] : [b, a];
  const startA = a.start ?? 0;
  const startB = b.start ?? 0;
  return startA <= startB ? [a, b] : [b, a];
}

function buildSeverityReason(
  severity: ContradictionSeverity,
  subtype: ContradictionSubtype
): string {
  if (severity === "critical" || severity === "high") {
    switch (subtype) {
      case "budget":
        return "High priority because conflicting budgets directly alter commercial feasibility and project pricing.";
      case "deadline":
        return "High priority because conflicting launch dates alter delivery scheduling and resource allocation.";
      case "inclusion_exclusion":
      case "feature":
        return "High priority because building or omitting a core feature changes architecture and estimates.";
      case "numerical_constraint":
        return "High priority because differing scope quantities directly affect design and build effort.";
      case "platform":
        return "High priority because target OS constraints dictate the codebase and mobile framework choice.";
      default:
        return "High priority because this conflict affects core deliverables, constraints, or project feasibility.";
    }
  }
  if (severity === "medium") {
    return "Medium priority because ownership, technical preferences, or secondary scope boundaries require confirmation before work begins.";
  }
  return "Low priority because this reflects a minor or stylistic preference conflict that should be confirmed.";
}

function findMatchingRequirementId(
  category: ContradictionCategory,
  subtype: ContradictionSubtype,
  conflictTitle: string,
  requirements: Requirement[],
  earlier: PositionedClaim,
  later: PositionedClaim
): string | null {
  const matchCtx = {
    category,
    subtype,
    title: conflictTitle,
    evidenceQuotes: [earlier.quote, later.quote],
  };

  // 1. Direct offset or quote match strictly within semantically compatible requirements
  for (const req of requirements) {
    if (!isRequirementCompatibleWithConflict(req, matchCtx)) {
      continue;
    }
    if (
      earlier.relevantSourceRequirementId &&
      req.id === earlier.relevantSourceRequirementId
    ) {
      return req.id;
    }
    if (
      later.relevantSourceRequirementId &&
      req.id === later.relevantSourceRequirementId
    ) {
      return req.id;
    }

    if (req.evidenceReferences && req.evidenceReferences.length > 0) {
      const refMatch = req.evidenceReferences.some(
        (ref) =>
          (ref.messageId === earlier.messageId &&
            earlier.quote.includes(ref.evidenceQuote)) ||
          (ref.messageId === later.messageId &&
            later.quote.includes(ref.evidenceQuote)) ||
          (earlier.start !== null &&
            earlier.end !== null &&
            ref.messageId === earlier.messageId &&
            ref.evidenceStart < earlier.end &&
            earlier.start < ref.evidenceEnd) ||
          (later.start !== null &&
            later.end !== null &&
            ref.messageId === later.messageId &&
            ref.evidenceStart < later.end &&
            later.start < ref.evidenceEnd)
      );
      if (refMatch) return req.id;
    }

    if (
      req.evidenceQuote &&
      (earlier.quote.toLowerCase().includes(req.evidenceQuote.toLowerCase()) ||
        later.quote.toLowerCase().includes(req.evidenceQuote.toLowerCase()))
    ) {
      return req.id;
    }
  }

  // 2. Category / subtype fallback match strictly within compatible requirements
  const catKeywords: Record<ContradictionSubtype, string[]> = {
    deadline: ["launch", "deadline", "timeline", "date", "deliver"],
    budget: ["budget", "cost", "price", "inr", "usd"],
    feature: ["login", "account", "payment", "stripe", "checkout", "blog", "cart"],
    inclusion_exclusion: ["payment", "stripe", "login", "account", "exclusion", "blog"],
    numerical_constraint: ["page", "pages", "screen", "screens", "product", "user"],
    platform: ["android", "ios", "mobile", "platform", "web"],
    design: ["dark", "light", "theme", "design", "style"],
    ownership: ["content", "copy", "photo", "ownership", "hosting", "responsib"],
    technical_constraint: ["wordpress", "react", "shopify", "stack", "database"],
    other: [],
  };
  const keys = catKeywords[subtype] ?? [];
  for (const req of requirements) {
    if (!isRequirementCompatibleWithConflict(req, matchCtx)) continue;
    const text = `${req.title} ${req.description} ${req.category}`.toLowerCase();
    if (keys.some((k) => text.includes(k))) {
      return req.id;
    }
  }

  const byCat = requirements.find(
    (r) =>
      isRequirementCompatibleWithConflict(r, matchCtx) &&
      ((category === "timeline" && r.category === "timeline") ||
        (category === "budget" && r.category === "budget") ||
        (category === "content_ownership" &&
          (r.category === "content_ownership" || r.category === "responsibilities")) ||
        (category === "technical_requirements" && r.category === "constraints"))
  );
  return byCat?.id ?? null;
}

function truncateAtWordBoundary(text: string, maxLen: number): string {
  const clean = text.trim().replace(/\s+/g, " ");
  if (!clean) return "";
  if (clean.length <= maxLen) return clean;
  const slice = clean.slice(0, maxLen);
  const lastSpace = slice.lastIndexOf(" ");
  return (lastSpace >= Math.floor(maxLen * 0.5) ? slice.slice(0, lastSpace) : slice).replace(
    /[,;:\-\s]+$/,
    ""
  );
}

function buildClarificationSourceLabel(req: Requirement): string {
  const categoryTopicMap: Partial<Record<Requirement["category"], string>> = {
    timeline: "Timeline Milestones",
    pages: "Pages & Scope",
    exclusions: "Scope Exclusions",
    features: "Features",
    acceptance_criteria: "Acceptance Criteria",
    design: "Design Preferences",
    responsibilities: "Responsibilities",
    content_ownership: "Content Ownership",
    budget: "Budget",
    objective: "Business Objective",
  };
  const fallbackTopic = categoryTopicMap[req.category];
  const cleanTitle = req.title.trim().replace(/\s+/g, " ");
  if (cleanTitle.length <= 40) {
    return `Approved Client Clarification (${cleanTitle})`;
  }
  if (fallbackTopic) {
    return `Approved Client Clarification (${fallbackTopic})`;
  }
  return `Approved Client Clarification (${truncateAtWordBoundary(cleanTitle, 40)})`;
}

function buildEvidencePair(
  earlier: PositionedClaim,
  later: PositionedClaim,
  affectedReqId: string | null
): ContradictionEvidenceRef[] {
  const quoteA = earlier.quote.slice(0, 600);
  const endA =
    earlier.sourceType === "client_message" && earlier.start !== null
      ? earlier.start + quoteA.length
      : earlier.sourceType === "client_message"
        ? earlier.end
        : null;
  const quoteB = later.quote.slice(0, 600);
  const endB =
    later.sourceType === "client_message" && later.start !== null
      ? later.start + quoteB.length
      : later.sourceType === "client_message"
        ? later.end
        : null;

  return [
    {
      role: "earlier",
      sourceType: earlier.sourceType,
      messageId: earlier.sourceType === "client_message" ? earlier.messageId : null,
      answerId:
        earlier.sourceType === "clarification_answer" ? earlier.answerId : null,
      relevantSourceRequirementId:
        earlier.relevantSourceRequirementId ?? affectedReqId,
      sourceSequence: earlier.sourceSequence,
      sourceLabel: truncateAtWordBoundary(earlier.sourceLabel, 110) || "Source",
      evidenceQuote: quoteA,
      evidenceStart: earlier.sourceType === "client_message" ? earlier.start : null,
      evidenceEnd: endA,
      sortOrder: 0,
    },
    {
      role: "later",
      sourceType: later.sourceType,
      messageId: later.sourceType === "client_message" ? later.messageId : null,
      answerId: later.sourceType === "clarification_answer" ? later.answerId : null,
      relevantSourceRequirementId:
        later.relevantSourceRequirementId ?? affectedReqId,
      sourceSequence: later.sourceSequence,
      sourceLabel: truncateAtWordBoundary(later.sourceLabel, 110) || "Source",
      evidenceQuote: quoteB,
      evidenceStart: later.sourceType === "client_message" ? later.start : null,
      evidenceEnd: endB,
      sortOrder: 1,
    },
  ];
}

const STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "that",
  "this",
  "must",
  "have",
  "shall",
  "should",
  "will",
  "from",
  "only",
  "into",
  "about",
  "include",
  "functionality",
  "website",
  "application",
  "app",
  "project",
  "build",
  "create",
  "exactly",
  "fixed",
  "maximum",
  "minimum",
  "be",
  "is",
  "are",
  "to",
  "of",
  "in",
  "on",
  "at",
  "a",
  "an",
]);

function normalizeQuoteForMatch(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[\u20B9]|rs\.?/g, " inr ")
    .replace(/[.,;:!?"'()[\]{}]/g, " ")
    .replace(/\bzero\b/g, "0")
    .replace(/\bone\b/g, "1")
    .replace(/\btwo\b/g, "2")
    .replace(/\bthree\b/g, "3")
    .replace(/\bfour\b/g, "4")
    .replace(/\bfive\b/g, "5")
    .replace(/\bsix\b/g, "6")
    .replace(/\bseven\b/g, "7")
    .replace(/\beight\b/g, "8")
    .replace(/\bnine\b/g, "9")
    .replace(/\bten\b/g, "10")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenizeTopic(text: string): Set<string> {
  const norm = normalizeQuoteForMatch(text);
  const tokens = norm.split(" ").filter((t) => t.length >= 2 && !STOPWORDS.has(t));
  return new Set(tokens);
}

function quotesSignificantlyOverlap(a: string, b: string): boolean {
  const la = normalizeQuoteForMatch(a);
  const lb = normalizeQuoteForMatch(b);
  if (!la || !lb) return false;
  if (la === lb || la.includes(lb) || lb.includes(la)) return true;

  const ta = tokenizeTopic(a);
  const tb = tokenizeTopic(b);
  if (ta.size === 0 || tb.size === 0) return false;
  let shared = 0;
  for (const t of ta) {
    if (tb.has(t)) shared += 1;
  }
  const minSize = Math.min(ta.size, tb.size);
  return shared >= 1 && shared / minSize >= 0.65;
}

function computeSemanticSubjectSignature(
  subtype: ContradictionSubtype,
  quoteA: string,
  quoteB: string,
  topicHint?: string
): string | null {
  const sliceA: ClauseSlice = { text: quoteA, start: 0, end: quoteA.length };
  const sliceB: ClauseSlice = { text: quoteB, start: 0, end: quoteB.length };

  if (subtype === "deadline") {
    const dA = extractDeadlineClaims(sliceA)[0];
    const dB = extractDeadlineClaims(sliceB)[0];
    if (dA && dB) {
      const pair = [dA.isoDate, dB.isoDate].sort();
      return `deadline|${dA.milestoneScope}|${pair.join("|")}`;
    }
  }

  if (subtype === "budget") {
    const bA = extractBudgetClaims(sliceA)[0];
    const bB = extractBudgetClaims(sliceB)[0];
    if (bA && bB && bA.currency === bB.currency) {
      const pair = [bA.amount, bB.amount].sort((x, y) => x - y);
      return `budget|${bA.currency}|${pair.join("|")}`;
    }
  }

  if (subtype === "numerical_constraint") {
    const nA = extractNumericCountClaims(sliceA)[0];
    const nB = extractNumericCountClaims(sliceB)[0];
    if (nA && nB && nA.unit === nB.unit) {
      const pair = [nA.value, nB.value].sort((x, y) => x - y);
      return `numeric|${nA.unit}|${pair.join("|")}`;
    }
  }

  if (subtype === "platform") {
    const pA = extractPlatformClaims(sliceA)[0];
    const pB = extractPlatformClaims(sliceB)[0];
    if (pA && pB) {
      return `platform|${[pA.platform, pB.platform].sort().join("|")}`;
    }
  }

  if (subtype === "design") {
    const dA = extractDesignThemeClaims(sliceA)[0];
    const dB = extractDesignThemeClaims(sliceB)[0];
    if (dA && dB) {
      return `design|${[dA.theme, dB.theme].sort().join("|")}`;
    }
  }

  if (subtype === "ownership") {
    const oA = extractOwnershipClaims(sliceA)[0];
    const oB = extractOwnershipClaims(sliceB)[0];
    if (oA && oB && oA.asset === oB.asset) {
      return `ownership|${oA.asset}`;
    }
  }

  if (subtype === "technical_constraint") {
    const tA = extractTechStackClaims(sliceA)[0];
    const tB = extractTechStackClaims(sliceB)[0];
    if (tA && tB && tA.technology === tB.technology) {
      return `tech|${tA.technology}`;
    }
  }

  if (subtype === "inclusion_exclusion" || subtype === "feature") {
    const fA = extractFeaturePolarityClaims(sliceA);
    const fB = extractFeaturePolarityClaims(sliceB);
    const sharedTopics = fA
      .filter((ca) => fB.some((cb) => cb.topic === ca.topic))
      .map((ca) => ca.topic);
    if (topicHint) {
      const hintLower = topicHint.toLowerCase();
      for (const topic of sharedTopics) {
        if (
          hintLower.includes(`feature-${topic}`) ||
          (topic === "accounts" &&
            /\b(?:login|account|auth|sign[\s-]?in)\b/i.test(hintLower)) ||
          (topic === "payments" &&
            /\b(?:payment|stripe|paypal|checkout|razorpay)\b/i.test(hintLower)) ||
          hintLower.includes(topic)
        ) {
          return `feature|${topic}`;
        }
      }
    }
    if (sharedTopics.length === 1) {
      return `feature|${sharedTopics[0]}`;
    }
    if (sharedTopics.length > 1) {
      return `feature|${sharedTopics.sort().join("+")}`;
    }
  }

  return null;
}

function areSubtypesSemanticallyCompatible(
  a: ContradictionSubtype,
  b: ContradictionSubtype
): boolean {
  if (a === b) return true;
  if (
    (a === "feature" && b === "inclusion_exclusion") ||
    (a === "inclusion_exclusion" && b === "feature")
  ) {
    return true;
  }
  if (a === "other" || b === "other") return true;
  return false;
}

function buildSpanKey(ev: {
  sourceType: "client_message" | "clarification_answer";
  messageId: string | null;
  answerId: string | null;
  start: number | null;
  end: number | null;
  quote: string;
}): string {
  if (ev.sourceType === "clarification_answer" && ev.answerId) {
    return `ans:${ev.answerId}:${normalizeQuoteForMatch(ev.quote)}`;
  }
  return `msg:${ev.messageId ?? "0"}:${ev.start ?? 0}:${ev.end ?? 0}`;
}

function spanOverlapsList(
  span: PositionedClaim,
  rejectedSpans: Array<{
    sourceType: "client_message" | "clarification_answer";
    messageId: string | null;
    answerId: string | null;
    start: number | null;
    end: number | null;
    quote: string;
  }>
): boolean {
  return rejectedSpans.some((rej) => {
    if (rej.sourceType !== span.sourceType) return false;
    if (rej.sourceType === "clarification_answer") {
      return rej.answerId === span.answerId && quotesSignificantlyOverlap(rej.quote, span.quote);
    }
    if (rej.messageId !== span.messageId) return false;
    if (
      rej.start !== null &&
      rej.end !== null &&
      span.start !== null &&
      span.end !== null &&
      rej.start < span.end &&
      span.start < rej.end
    ) {
      return true;
    }
    return quotesSignificantlyOverlap(rej.quote, span.quote);
  });
}

function areDifferentContextPairs(
  a: { roleScope?: string; stageScope?: string; isConditional?: boolean },
  b: { roleScope?: string; stageScope?: string; isConditional?: boolean }
): boolean {
  if (a.isConditional || b.isConditional) return true;
  if (a.stageScope && b.stageScope && a.stageScope !== b.stageScope) return true;
  if (
    a.roleScope &&
    b.roleScope &&
    a.roleScope !== "general" &&
    b.roleScope !== "general" &&
    a.roleScope !== b.roleScope
  ) {
    return true;
  }
  return false;
}

function normalizeCandidateRoleHint(quote: string): {
  roleScope: string;
  stageScope: string;
  isConditional: boolean;
} {
  const ctx = extractClauseContext(quote);
  return {
    roleScope: ctx.roleScope,
    stageScope: ctx.stageScope,
    isConditional: ctx.isConditional,
  };
}

function formatMoney(currency: string, amount: number): string {
  if (currency === "INR") return `INR ${amount.toLocaleString("en-IN")}`;
  if (currency === "USD") return `$${amount.toLocaleString("en-US")}`;
  return `${currency} ${amount.toLocaleString("en-US")}`;
}

export function detectRequirementContradictions(
  options: DetectContradictionsOptions
): DetectContradictionsOutput {
  const {
    messages,
    requirements,
    rawCandidates,
    semanticAnalysisFailed,
    existingContradictions = [],
  } = options;
  const warnings: string[] = [];
  const findings: WorkspaceContradictionItem[] = [];
  const seenKeys = new Set<string>();

  // Track previously resolved or dismissed conflicts so re-analysis preserves
  // human decisions, avoids recreating dismissed false positives, and skips
  // re-pairing rejected historical statements against new follow-ups.
  const settledHistory = existingContradictions.filter(
    (c) => c.resolutionStatus === "resolved" || c.resolutionStatus === "dismissed"
  );
  const rejectedHistoricalSpans: Array<{
    sourceType: "client_message" | "clarification_answer";
    messageId: string | null;
    answerId: string | null;
    start: number | null;
    end: number | null;
    quote: string;
  }> = [];

  for (const prev of settledHistory) {
    if (prev.resolutionStatus !== "resolved") continue;
    const evA = prev.evidence.find((e) => e.role === "earlier") ?? prev.evidence[0];
    const evB = prev.evidence.find((e) => e.role === "later") ?? prev.evidence[1];
    const pushRejected = (ev: ContradictionEvidenceRef | undefined) => {
      if (!ev) return;
      rejectedHistoricalSpans.push({
        sourceType: ev.sourceType,
        messageId: ev.messageId,
        answerId: ev.answerId,
        start: ev.evidenceStart,
        end: ev.evidenceEnd,
        quote: ev.evidenceQuote,
      });
    };
    if (prev.resolutionAction === "accept_later") {
      pushRejected(evA);
    } else if (prev.resolutionAction === "accept_earlier") {
      pushRejected(evB);
    } else if (
      prev.resolutionAction === "manual_clarified" ||
      prev.resolutionAction === "accept_revised"
    ) {
      pushRejected(evA);
      pushRejected(evB);
    }
  }

  const matchesSettledConflict = (
    subtype: ContradictionSubtype,
    earlier: PositionedClaim,
    later: PositionedClaim
  ): boolean => {
    const incomingSig = computeSemanticSubjectSignature(
      subtype,
      earlier.quote,
      later.quote
    );
    return settledHistory.some((prev) => {
      if (!areSubtypesSemanticallyCompatible(prev.subtype, subtype)) return false;
      const pA = prev.evidence.find((e) => e.role === "earlier") ?? prev.evidence[0];
      const pB = prev.evidence.find((e) => e.role === "later") ?? prev.evidence[1];
      if (!pA || !pB) return false;
      const prevSig = computeSemanticSubjectSignature(
        prev.subtype,
        pA.evidenceQuote,
        pB.evidenceQuote
      );
      if (incomingSig && prevSig) {
        return incomingSig === prevSig;
      }
      const samePairForward =
        (pA.messageId ?? pA.answerId) === (earlier.messageId ?? earlier.answerId) &&
        (pB.messageId ?? pB.answerId) === (later.messageId ?? later.answerId) &&
        quotesSignificantlyOverlap(pA.evidenceQuote, earlier.quote) &&
        quotesSignificantlyOverlap(pB.evidenceQuote, later.quote);
      const samePairReverse =
        (pA.messageId ?? pA.answerId) === (later.messageId ?? later.answerId) &&
        (pB.messageId ?? pB.answerId) === (earlier.messageId ?? earlier.answerId) &&
        quotesSignificantlyOverlap(pA.evidenceQuote, later.quote) &&
        quotesSignificantlyOverlap(pB.evidenceQuote, earlier.quote);
      return samePairForward || samePairReverse;
    });
  };

  type IndexedClause = {
    sourceType: "client_message" | "clarification_answer";
    messageId: string | null;
    answerId: string | null;
    sourceSequence: number | null;
    sourceLabel: string;
    relevantSourceRequirementId: string | null;
    slice: ClauseSlice;
  };

  const allClauses: IndexedClause[] = [];

  for (const msg of messages) {
    const clauses = splitClausesWithOffsets(msg.body);
    for (const slice of clauses) {
      allClauses.push({
        sourceType: "client_message",
        messageId: msg.id,
        answerId: null,
        sourceSequence: msg.sequenceNumber,
        sourceLabel: msg.label,
        relevantSourceRequirementId: null,
        slice,
      });
    }
  }

  // Also scan approved clarification_answer requirements so new follow-up messages
  // conflicting with previously approved client answers are flagged without silently
  // overwriting approved scope.
  for (const req of requirements) {
    if (
      req.provenanceType === "clarification_answer" &&
      req.evidenceQuote &&
      req.evidenceQuote.trim().length >= 4 &&
      req.sourceAnswerId &&
      UUID_REGEX.test(req.sourceAnswerId)
    ) {
      const syntheticBody = req.evidenceQuote.trim();
      const splitParts = splitClausesWithOffsets(syntheticBody);
      const clausesToAdd =
        splitParts.length > 0
          ? splitParts
          : [{ text: syntheticBody, start: 0, end: syntheticBody.length }];
      for (const slice of clausesToAdd) {
        allClauses.push({
          sourceType: "clarification_answer",
          messageId: null,
          answerId: req.sourceAnswerId,
          sourceSequence: null,
          sourceLabel: buildClarificationSourceLabel(req),
          relevantSourceRequirementId: req.id,
          slice,
        });
      }
    }
  }

  const pushFinding = (params: {
    topicKey: string;
    category: ContradictionCategory;
    subtype: ContradictionSubtype;
    title: string;
    explanation: string;
    impactSummary: string;
    severity: ContradictionSeverity;
    suggestedQuestion: string;
    detectionMethod: "rule" | "ai" | "hybrid";
    a: PositionedClaim;
    b: PositionedClaim;
  }) => {
    const [earlier, later] = orderEarlierLater(params.a, params.b);

    // Never emit a contradiction where both sides cite the identical span in the same message
    if (
      earlier.sourceType === "client_message" &&
      later.sourceType === "client_message" &&
      earlier.messageId === later.messageId &&
      earlier.start === later.start &&
      earlier.end === later.end
    ) {
      return;
    }

    const dedupeKey = makeDedupeKey(
      params.category,
      params.subtype,
      params.topicKey,
      earlier,
      later
    );

    if (seenKeys.has(dedupeKey)) return;

    // Skip if this conflict reproduces an already resolved/dismissed decision, or
    // re-raises a span explicitly rejected by an earlier human resolution.
    if (
      matchesSettledConflict(params.subtype, earlier, later) ||
      spanOverlapsList(earlier, rejectedHistoricalSpans) ||
      spanOverlapsList(later, rejectedHistoricalSpans)
    ) {
      return;
    }

    const incomingSig = computeSemanticSubjectSignature(
      params.subtype,
      earlier.quote,
      later.quote,
      `${params.topicKey} ${params.title}`
    );

    // Cross-category semantic deduplication: merge rules and AI phrasing of the same
    // underlying subject/facts instead of creating duplicate conflict cards.
    const duplicate = findings.find((f) => {
      if (!areSubtypesSemanticallyCompatible(f.subtype, params.subtype)) {
        return false;
      }
      if (f.evidence.length < 2) return false;
      const fA = f.evidence[0]!;
      const fB = f.evidence[1]!;

      const existingSig = computeSemanticSubjectSignature(
        f.subtype,
        fA.evidenceQuote,
        fB.evidenceQuote,
        `${f.dedupeKey} ${f.title}`
      );
      if (incomingSig && existingSig) {
        return incomingSig === existingSig;
      }

      const forwardMatch =
        quotesSignificantlyOverlap(fA.evidenceQuote, earlier.quote) &&
        quotesSignificantlyOverlap(fB.evidenceQuote, later.quote);
      const reverseMatch =
        quotesSignificantlyOverlap(fA.evidenceQuote, later.quote) &&
        quotesSignificantlyOverlap(fB.evidenceQuote, earlier.quote);
      return forwardMatch || reverseMatch;
    });

    if (duplicate) {
      if (
        (duplicate.detectionMethod === "rule" && params.detectionMethod === "ai") ||
        (duplicate.detectionMethod === "ai" && params.detectionMethod === "rule")
      ) {
        duplicate.detectionMethod = "hybrid";
      }

      // Preserve distinct complementary spans (e.g. concise AI phrase or repeated mention)
      const incomingRefs = buildEvidencePair(
        earlier,
        later,
        duplicate.affectedSourceRequirementId ?? null
      );
      for (const ref of incomingRefs) {
        if (duplicate.evidence.length >= 12) break;
        const alreadyInEvidence = duplicate.evidence.some(
          (ev) =>
            ev.sourceType === ref.sourceType &&
            ev.messageId === ref.messageId &&
            ev.answerId === ref.answerId &&
            ev.evidenceStart === ref.evidenceStart &&
            ev.evidenceEnd === ref.evidenceEnd
        );
        if (!alreadyInEvidence) {
          duplicate.evidence.push({
            ...ref,
            role: "supporting",
            sortOrder: duplicate.evidence.length,
          });
        }
      }
      return;
    }

    seenKeys.add(dedupeKey);
    const affectedSourceReqId = findMatchingRequirementId(
      params.category,
      params.subtype,
      params.title,
      requirements,
      earlier,
      later
    );

    const safeEarlier: PositionedClaim = {
      ...earlier,
      relevantSourceRequirementId: affectedSourceReqId,
    };
    const safeLater: PositionedClaim = {
      ...later,
      relevantSourceRequirementId: affectedSourceReqId,
    };

    findings.push({
      id: dedupeKey,
      dedupeKey,
      affectedSourceRequirementId: affectedSourceReqId,
      category: params.category,
      subtype: params.subtype,
      title: params.title.trim().slice(0, 200),
      explanation: params.explanation.trim().slice(0, 1200),
      impactSummary: params.impactSummary.trim().slice(0, 600),
      severity: params.severity,
      severityReason: buildSeverityReason(params.severity, params.subtype).slice(0, 400),
      suggestedQuestion: params.suggestedQuestion.trim().slice(0, 320),
      detectionMethod: params.detectionMethod,
      resolutionStatus: "open",
      resolutionAction: null,
      resolutionExplanation: null,
      resolutionValue: null,
      resolvedAt: null,
      linkedQuestionId: null,
      evidence: buildEvidencePair(safeEarlier, safeLater, affectedSourceReqId),
    });
  };

  // Extract normalized claims across all clauses
  const toPositioned = (
    c: IndexedClause,
    quote: string,
    start: number,
    end: number
  ): PositionedClaim => ({
    sourceType: c.sourceType,
    messageId: c.messageId,
    answerId: c.answerId,
    sourceSequence: c.sourceSequence,
    sourceLabel: c.sourceLabel,
    relevantSourceRequirementId: c.relevantSourceRequirementId,
    quote,
    start: c.sourceType === "client_message" ? start : null,
    end: c.sourceType === "client_message" ? end : null,
  });

  const isClaimRejected = (clause: IndexedClause, quote: string, start: number, end: number) =>
    spanOverlapsList(toPositioned(clause, quote, start, end), rejectedHistoricalSpans);

  // 1. Deadline conflicts (active sequential transitions + repeated-date suppression)
  const rawDeadlineEntries = allClauses
    .flatMap((c) => extractDeadlineClaims(c.slice).map((d) => ({ clause: c, claim: d })))
    .filter((e) => !isClaimRejected(e.clause, e.claim.quote, e.claim.start, e.claim.end));

  const deadlineEntries: typeof rawDeadlineEntries = [];
  for (const entry of rawDeadlineEntries) {
    const repeatedSameValue = deadlineEntries.some(
      (prev) =>
        !areDifferentContextPairs(prev.claim, entry.claim) &&
        prev.claim.milestoneScope === entry.claim.milestoneScope &&
        prev.claim.hasYear === entry.claim.hasYear &&
        prev.claim.isoDate === entry.claim.isoDate
    );
    if (!repeatedSameValue) {
      deadlineEntries.push(entry);
    }
  }

  for (let j = 1; j < deadlineEntries.length; j += 1) {
    const b = deadlineEntries[j]!;
    // Find the latest active conflicting precedent in the same milestone/role context
    for (let i = j - 1; i >= 0; i -= 1) {
      const a = deadlineEntries[i]!;
      if (areDifferentContextPairs(a.claim, b.claim)) continue;
      if (a.claim.hasYear !== b.claim.hasYear) continue;
      if (
        a.claim.milestoneScope !== b.claim.milestoneScope &&
        !(
          a.claim.milestoneScope === "general" &&
          b.claim.milestoneScope === "general"
        )
      ) {
        continue;
      }
      if (a.claim.isoDate === b.claim.isoDate) continue;

      pushFinding({
        topicKey: `deadline-${a.claim.isoDate}-${b.claim.isoDate}`,
        category: "timeline",
        subtype: "deadline",
        title: "Conflicting project delivery deadline",
        explanation: `${a.clause.sourceLabel} specifies "${a.claim.displayLabel}", whereas ${b.clause.sourceLabel} states "${b.claim.displayLabel}" for the same milestone.`,
        impactSummary:
          "Development sprint schedules, QA handoff, and go-live commitments cannot target both dates simultaneously.",
        severity: "high",
        suggestedQuestion: `Should the target delivery date be ${a.claim.displayLabel} or ${b.claim.displayLabel}?`,
        detectionMethod: "rule",
        a: toPositioned(a.clause, a.claim.quote, a.claim.start, a.claim.end),
        b: toPositioned(b.clause, b.claim.quote, b.claim.start, b.claim.end),
      });
      break;
    }
  }

  // 2. Budget conflicts (same currency; active sequential transitions + repeated-amount suppression)
  const rawBudgetEntries = allClauses
    .flatMap((c) => extractBudgetClaims(c.slice).map((b) => ({ clause: c, claim: b })))
    .filter((e) => !isClaimRejected(e.clause, e.claim.quote, e.claim.start, e.claim.end));

  const budgetEntries: typeof rawBudgetEntries = [];
  for (const entry of rawBudgetEntries) {
    const repeatedSameAmount = budgetEntries.some(
      (prev) =>
        !areDifferentContextPairs(prev.claim, entry.claim) &&
        prev.claim.currency === entry.claim.currency &&
        Math.abs(prev.claim.amount - entry.claim.amount) < 0.01 &&
        prev.claim.bound === entry.claim.bound
    );
    if (!repeatedSameAmount) {
      budgetEntries.push(entry);
    }
  }

  for (let j = 1; j < budgetEntries.length; j += 1) {
    const b = budgetEntries[j]!;
    for (let i = j - 1; i >= 0; i -= 1) {
      const a = budgetEntries[i]!;
      if (areDifferentContextPairs(a.claim, b.claim)) continue;
      if (a.claim.currency !== b.claim.currency) continue;
      if (Math.abs(a.claim.amount - b.claim.amount) < 0.01) continue;

      const compatibleMinFixed =
        (a.claim.bound === "min" && b.claim.bound === "fixed" && b.claim.amount >= a.claim.amount) ||
        (b.claim.bound === "min" && a.claim.bound === "fixed" && a.claim.amount >= b.claim.amount);
      const compatibleMaxFixed =
        (a.claim.bound === "max" && b.claim.bound === "fixed" && b.claim.amount <= a.claim.amount) ||
        (b.claim.bound === "max" && a.claim.bound === "fixed" && a.claim.amount <= b.claim.amount);
      const compatibleMinMax =
        (a.claim.bound === "min" && b.claim.bound === "max" && a.claim.amount <= b.claim.amount) ||
        (b.claim.bound === "min" && a.claim.bound === "max" && b.claim.amount <= a.claim.amount);
      if (compatibleMinFixed || compatibleMaxFixed || compatibleMinMax) continue;

      const labelA = formatMoney(a.claim.currency, a.claim.amount);
      const labelB = formatMoney(b.claim.currency, b.claim.amount);
      pushFinding({
        topicKey: `budget-${a.claim.currency}`,
        category: "budget",
        subtype: "budget",
        title: "Contradictory project budget constraint",
        explanation: `${a.clause.sourceLabel} sets a ${a.claim.bound} budget of ${labelA}, while ${b.clause.sourceLabel} specifies a ${b.claim.bound} limit of ${labelB}.`,
        impactSummary:
          "Feature scope, third-party integrations, and commercial feasibility depend on which budget cap applies.",
        severity: "high",
        suggestedQuestion: `Can you confirm whether the approved project budget is ${labelA} or ${labelB}?`,
        detectionMethod: "rule",
        a: toPositioned(a.clause, a.claim.quote, a.claim.start, a.claim.end),
        b: toPositioned(b.clause, b.claim.quote, b.claim.start, b.claim.end),
      });
      break;
    }
  }

  // 3. Numerical count conflicts (same unit; active sequential transitions + repeated-value suppression)
  const rawCountEntries = allClauses
    .flatMap((c) => extractNumericCountClaims(c.slice).map((n) => ({ clause: c, claim: n })))
    .filter((e) => !isClaimRejected(e.clause, e.claim.quote, e.claim.start, e.claim.end));

  const countEntries: typeof rawCountEntries = [];
  for (const entry of rawCountEntries) {
    const repeatedSameValue = countEntries.some(
      (prev) =>
        !areDifferentContextPairs(prev.claim, entry.claim) &&
        prev.claim.unit === entry.claim.unit &&
        prev.claim.value === entry.claim.value &&
        prev.claim.bound === entry.claim.bound
    );
    if (!repeatedSameValue) {
      countEntries.push(entry);
    }
  }

  for (let j = 1; j < countEntries.length; j += 1) {
    const b = countEntries[j]!;
    for (let i = j - 1; i >= 0; i -= 1) {
      const a = countEntries[i]!;
      if (areDifferentContextPairs(a.claim, b.claim)) continue;
      if (a.claim.unit !== b.claim.unit) continue;
      if (a.claim.value === b.claim.value) continue;
      if (a.claim.isAdditive || b.claim.isAdditive) continue;

      const compatible =
        (a.claim.bound === "min" && b.claim.bound === "exact" && b.claim.value >= a.claim.value) ||
        (b.claim.bound === "min" && a.claim.bound === "exact" && a.claim.value >= b.claim.value) ||
        (a.claim.bound === "max" && b.claim.bound === "exact" && b.claim.value <= a.claim.value) ||
        (b.claim.bound === "max" && a.claim.bound === "exact" && a.claim.value <= b.claim.value) ||
        (a.claim.bound === "min" && b.claim.bound === "max" && a.claim.value <= b.claim.value) ||
        (b.claim.bound === "min" && a.claim.bound === "max" && b.claim.value <= a.claim.value);
      if (compatible) continue;

      pushFinding({
        topicKey: `numeric-${a.claim.unit}-${Math.min(a.claim.value, b.claim.value)}-${Math.max(a.claim.value, b.claim.value)}`,
        category: "project_scope",
        subtype: "numerical_constraint",
        title: `Conflicting ${a.claim.unit} count requirement`,
        explanation: `${a.clause.sourceLabel} requires ${a.claim.value} ${a.claim.unit}, whereas ${b.clause.sourceLabel} specifies ${b.claim.value} ${b.claim.unit}.`,
        impactSummary:
          "UI layout planning, content preparation, and build estimation change depending on the exact quantity required.",
        severity: "high",
        suggestedQuestion: `Should the deliverables include ${a.claim.value} ${a.claim.unit} or ${b.claim.value} ${b.claim.unit}?`,
        detectionMethod: "rule",
        a: toPositioned(a.clause, a.claim.quote, a.claim.start, a.claim.end),
        b: toPositioned(b.clause, b.claim.quote, b.claim.start, b.claim.end),
      });
      break;
    }
  }

  // 4. Platform conflicts (e.g., "Android only" vs "must support iOS")
  const platformEntries = allClauses.flatMap((c) =>
    extractPlatformClaims(c.slice).map((p) => ({ clause: c, claim: p }))
  );
  for (let i = 0; i < platformEntries.length; i += 1) {
    for (let j = i + 1; j < platformEntries.length; j += 1) {
      const a = platformEntries[i]!;
      const b = platformEntries[j]!;
      if (areDifferentContextPairs(a.claim, b.claim)) continue;

      const exclusiveClash =
        (a.claim.polarity === "exclusive_only" &&
          b.claim.polarity !== "exclude" &&
          a.claim.platform !== b.claim.platform) ||
        (b.claim.polarity === "exclusive_only" &&
          a.claim.polarity !== "exclude" &&
          a.claim.platform !== b.claim.platform);

      const includeExcludeClash =
        a.claim.platform === b.claim.platform &&
        ((a.claim.polarity === "exclude" && b.claim.polarity !== "exclude") ||
          (b.claim.polarity === "exclude" && a.claim.polarity !== "exclude"));

      if (!exclusiveClash && !includeExcludeClash) continue;

      pushFinding({
        topicKey: `platform-${[a.claim.platform, b.claim.platform].sort().join("-")}`,
        category: "technical_requirements",
        subtype: "platform",
        title: "Conflicting target platform requirement",
        explanation: `${a.clause.sourceLabel} limits or targets "${a.claim.quote}", while ${b.clause.sourceLabel} states "${b.claim.quote}".`,
        impactSummary:
          "Technology selection (native vs cross-platform), app-store builds, and testing effort depend on supported operating systems.",
        severity: "high",
        suggestedQuestion:
          "Which platforms are mandatory for launch: Android only, iOS only, or both Android and iOS?",
        detectionMethod: "rule",
        a: toPositioned(a.clause, a.claim.quote, a.claim.start, a.claim.end),
        b: toPositioned(b.clause, b.claim.quote, b.claim.start, b.claim.end),
      });
    }
  }

  // 5. Design conflicts (e.g., dark-only vs light-only)
  const designEntries = allClauses.flatMap((c) =>
    extractDesignThemeClaims(c.slice).map((d) => ({ clause: c, claim: d }))
  );
  for (let i = 0; i < designEntries.length; i += 1) {
    for (let j = i + 1; j < designEntries.length; j += 1) {
      const a = designEntries[i]!;
      const b = designEntries[j]!;
      if (areDifferentContextPairs(a.claim, b.claim)) continue;
      if (a.claim.theme === b.claim.theme) continue;
      if (a.claim.exclusivity !== "exclusive" && b.claim.exclusivity !== "exclusive") {
        continue;
      }

      pushFinding({
        topicKey: "design-color-theme",
        category: "project_scope",
        subtype: "design",
        title: "Conflicting visual theme direction",
        explanation: `${a.clause.sourceLabel} requires a ${a.claim.theme} theme, whereas ${b.clause.sourceLabel} requires a ${b.claim.theme} theme.`,
        impactSummary:
          "UI tokens, contrast design, and visual styling cannot enforce two mutually exclusive single-theme constraints.",
        severity: "low",
        suggestedQuestion:
          "Should the UI use a dark theme, a light theme, or support switching between both?",
        detectionMethod: "rule",
        a: toPositioned(a.clause, a.claim.quote, a.claim.start, a.claim.end),
        b: toPositioned(b.clause, b.claim.quote, b.claim.start, b.claim.end),
      });
    }
  }

  // 6. Content ownership & responsibility conflicts
  const ownershipEntries = allClauses.flatMap((c) =>
    extractOwnershipClaims(c.slice).map((o) => ({ clause: c, claim: o }))
  );
  for (let i = 0; i < ownershipEntries.length; i += 1) {
    for (let j = i + 1; j < ownershipEntries.length; j += 1) {
      const a = ownershipEntries[i]!;
      const b = ownershipEntries[j]!;
      if (areDifferentContextPairs({ stageScope: a.claim.stageScope, isConditional: a.claim.isConditional }, { stageScope: b.claim.stageScope, isConditional: b.claim.isConditional })) {
        continue;
      }
      if (a.claim.asset !== b.claim.asset) continue;
      if (a.claim.owner === b.claim.owner) continue;

      pushFinding({
        topicKey: `ownership-${a.claim.asset}`,
        category: "content_ownership",
        subtype: "ownership",
        title: "Conflicting content creation responsibility",
        explanation: `${a.clause.sourceLabel} states the ${a.claim.owner} supplies content, while ${b.clause.sourceLabel} assigns content creation to the ${b.claim.owner}.`,
        impactSummary:
          "Copywriting timeline, project pricing, and launch readiness depend on who produces product content.",
        severity: "medium",
        suggestedQuestion:
          "Will your team provide all final product content and copy, or should the developer produce it?",
        detectionMethod: "rule",
        a: toPositioned(a.clause, a.claim.quote, a.claim.start, a.claim.end),
        b: toPositioned(b.clause, b.claim.quote, b.claim.start, b.claim.end),
      });
    }
  }

  // 7. Technical constraint conflicts (e.g., "must use WordPress" vs "WordPress must not be used")
  const techEntries = allClauses.flatMap((c) =>
    extractTechStackClaims(c.slice).map((t) => ({ clause: c, claim: t }))
  );
  for (let i = 0; i < techEntries.length; i += 1) {
    for (let j = i + 1; j < techEntries.length; j += 1) {
      const a = techEntries[i]!;
      const b = techEntries[j]!;
      if (areDifferentContextPairs({ stageScope: a.claim.stageScope, isConditional: a.claim.isConditional }, { stageScope: b.claim.stageScope, isConditional: b.claim.isConditional })) {
        continue;
      }
      if (a.claim.technology !== b.claim.technology) continue;
      if (a.claim.polarity === b.claim.polarity) continue;

      pushFinding({
        topicKey: `tech-${a.claim.technology}`,
        category: "technical_requirements",
        subtype: "technical_constraint",
        title: `Conflicting ${a.claim.technology} technical constraint`,
        explanation: `${a.clause.sourceLabel} requires ${a.claim.technology}, whereas ${b.clause.sourceLabel} explicitly prohibits using ${a.claim.technology}.`,
        impactSummary:
          "Backend/CMS architecture and implementation strategy cannot proceed while this platform constraint is disputed.",
        severity: "high",
        suggestedQuestion: `Should the project be built using ${a.claim.technology}, or is ${a.claim.technology} prohibited?`,
        detectionMethod: "rule",
        a: toPositioned(a.clause, a.claim.quote, a.claim.start, a.claim.end),
        b: toPositioned(b.clause, b.claim.quote, b.claim.start, b.claim.end),
      });
    }
  }

  // 8. Feature inclusion vs exclusion conflicts (payments, login/accounts, blog, etc.)
  const featureEntries = allClauses.flatMap((c) =>
    extractFeaturePolarityClaims(c.slice).map((f) => ({ clause: c, claim: f }))
  );
  for (let i = 0; i < featureEntries.length; i += 1) {
    for (let j = i + 1; j < featureEntries.length; j += 1) {
      const a = featureEntries[i]!;
      const b = featureEntries[j]!;
      if (areDifferentContextPairs(a.claim, b.claim)) continue;
      if (a.claim.topic !== b.claim.topic) continue;
      if (a.claim.polarity === b.claim.polarity) continue;

      const isInclusionExclusion = a.claim.topic === "payments" || a.claim.topic === "blog";
      const subtype: ContradictionSubtype = isInclusionExclusion
        ? "inclusion_exclusion"
        : "feature";
      const category: ContradictionCategory = isInclusionExclusion
        ? "project_scope"
        : "functional_requirements";

      const isCoreSeverity =
        a.claim.topic === "payments" ||
        a.claim.topic === "accounts" ||
        a.claim.mandatory ||
        b.claim.mandatory;

      const severity: ContradictionSeverity = isCoreSeverity ? "high" : "medium";

      const suggestedQuestion =
        a.claim.topic === "payments"
          ? "Should the website include online payment processing, or should online payments be excluded from the project?"
          : a.claim.topic === "accounts"
            ? "Should customer accounts and login be mandatory, optional, or completely excluded?"
            : `Should ${a.claim.displayTitle.toLowerCase()} be included or excluded from scope?`;

      pushFinding({
        topicKey: `feature-${a.claim.topic}`,
        category,
        subtype,
        title: `Conflicting ${a.claim.displayTitle.toLowerCase()} scope`,
        explanation: `${a.clause.sourceLabel} and ${b.clause.sourceLabel} give opposing instructions about whether to include or exclude ${a.claim.displayTitle.toLowerCase()}.`,
        impactSummary:
          "Including versus excluding this capability alters database models, user flows, security scope, and delivery effort.",
        severity,
        suggestedQuestion,
        detectionMethod: "rule",
        a: toPositioned(a.clause, a.claim.quote, a.claim.start, a.claim.end),
        b: toPositioned(b.clause, b.claim.quote, b.claim.start, b.claim.end),
      });
    }
  }

  // 9. Validate & merge Gemini semantic contradiction candidates (untrusted model output!)
  let rejectedAiCandidates = 0;
  const msgMap = new Map(messages.map((m) => [m.id, m]));

  for (const cand of rawCandidates ?? []) {
    const msgA =
      msgMap.get(cand.sourceA.messageId) ??
      messages.find((m) => matchEvidenceQuote(m.body, cand.sourceA.evidenceQuote).matched);
    const msgB =
      msgMap.get(cand.sourceB.messageId) ??
      messages.find((m) => matchEvidenceQuote(m.body, cand.sourceB.evidenceQuote).matched);

    if (!msgA || !msgB) {
      rejectedAiCandidates += 1;
      continue;
    }

    const matchA = matchEvidenceQuote(msgA.body, cand.sourceA.evidenceQuote);
    const matchB = matchEvidenceQuote(msgB.body, cand.sourceB.evidenceQuote);

    if (
      !matchA.matched ||
      !matchA.evidenceQuote ||
      matchA.evidenceStart === null ||
      matchA.evidenceEnd === null ||
      !matchB.matched ||
      !matchB.evidenceQuote ||
      matchB.evidenceStart === null ||
      matchB.evidenceEnd === null
    ) {
      rejectedAiCandidates += 1;
      continue;
    }

    // False-positive safety filter on AI candidates:
    // Reject distinct role/stage/conditional pairs, compatible ranges, and equivalent restatements
    const ctxA = normalizeCandidateRoleHint(matchA.evidenceQuote);
    const ctxB = normalizeCandidateRoleHint(matchB.evidenceQuote);
    if (areDifferentContextPairs(ctxA, ctxB)) {
      rejectedAiCandidates += 1;
      continue;
    }

    const sliceA: ClauseSlice = {
      text: matchA.evidenceQuote,
      start: matchA.evidenceStart,
      end: matchA.evidenceEnd,
    };
    const sliceB: ClauseSlice = {
      text: matchB.evidenceQuote,
      start: matchB.evidenceStart,
      end: matchB.evidenceEnd,
    };

    const rawCtxA = extractClauseContext(matchA.evidenceQuote);
    const rawCtxB = extractClauseContext(matchB.evidenceQuote);
    if (
      (rawCtxA.isAdditive || rawCtxB.isAdditive) &&
      cand.category !== "budget" &&
      cand.category !== "timeline" &&
      cand.subtype !== "numerical_constraint"
    ) {
      rejectedAiCandidates += 1;
      continue;
    }

    // Check equivalent / compatible budget values (₹50,000 == INR 50000, min <= fixed)
    if (cand.category === "budget" || cand.subtype === "budget") {
      const bA = extractBudgetClaims(sliceA);
      const bB = extractBudgetClaims(sliceB);
      if (bA.length === 1 && bB.length === 1) {
        const ca = bA[0]!;
        const cb = bB[0]!;
        if (ca.currency !== cb.currency) {
          rejectedAiCandidates += 1;
          continue;
        }
        const compatibleBudget =
          Math.abs(ca.amount - cb.amount) < 0.01 ||
          (ca.bound === "min" && cb.bound === "fixed" && cb.amount >= ca.amount) ||
          (cb.bound === "min" && ca.bound === "fixed" && ca.amount >= cb.amount) ||
          (ca.bound === "max" && cb.bound === "fixed" && cb.amount <= ca.amount) ||
          (cb.bound === "max" && ca.bound === "fixed" && ca.amount <= cb.amount) ||
          (ca.bound === "min" && cb.bound === "max" && ca.amount <= cb.amount) ||
          (cb.bound === "min" && ca.bound === "max" && cb.amount <= ca.amount);
        if (compatibleBudget) {
          rejectedAiCandidates += 1;
          continue;
        }
      }
    }

    // Check compatible numerical bounds/units (e.g. "at least 5 pages" + "8 pages", or 5 pages vs 10 products)
    const nA = extractNumericCountClaims(sliceA);
    const nB = extractNumericCountClaims(sliceB);
    if (
      nA.length === 1 &&
      nB.length === 1 &&
      (cand.subtype === "numerical_constraint" ||
        cand.category === "project_scope" ||
        cand.category === "deliverables")
    ) {
      const ca = nA[0]!;
      const cb = nB[0]!;
      const compatibleNumeric =
        ca.unit !== cb.unit ||
        ca.value === cb.value ||
        ca.isAdditive ||
        cb.isAdditive ||
        (ca.bound === "min" && cb.bound === "exact" && cb.value >= ca.value) ||
        (cb.bound === "min" && ca.bound === "exact" && ca.value >= cb.value) ||
        (ca.bound === "max" && cb.bound === "exact" && cb.value <= ca.value) ||
        (cb.bound === "max" && ca.bound === "exact" && ca.value <= cb.value) ||
        (ca.bound === "min" && cb.bound === "max" && ca.value <= cb.value) ||
        (cb.bound === "min" && ca.bound === "max" && cb.value <= ca.value);
      if (compatibleNumeric) {
        rejectedAiCandidates += 1;
        continue;
      }
    }

    // Check distinct milestone scopes or identical dates on timeline candidates
    if (cand.category === "timeline" || cand.subtype === "deadline") {
      const dA = extractDeadlineClaims(sliceA);
      const dB = extractDeadlineClaims(sliceB);
      if (dA.length === 1 && dB.length === 1) {
        const ca = dA[0]!;
        const cb = dB[0]!;
        if (
          ca.isoDate === cb.isoDate ||
          (ca.milestoneScope !== cb.milestoneScope &&
            !(ca.milestoneScope === "general" && cb.milestoneScope === "general"))
        ) {
          rejectedAiCandidates += 1;
          continue;
        }
      }
    }

    const subtype: ContradictionSubtype =
      cand.subtype ??
      (cand.category === "timeline"
        ? "deadline"
        : cand.category === "budget"
          ? "budget"
          : cand.category === "content_ownership"
            ? "ownership"
            : cand.category === "technical_requirements"
              ? "technical_constraint"
              : cand.category === "project_scope"
                ? "inclusion_exclusion"
                : "feature");

    const aiTopicKey =
      computeSemanticSubjectSignature(
        subtype,
        matchA.evidenceQuote,
        matchB.evidenceQuote
      ) ?? `${subtype}-${buildSpanKey({
        sourceType: "client_message",
        messageId: msgA.id,
        answerId: null,
        start: matchA.evidenceStart,
        end: matchA.evidenceEnd,
        quote: matchA.evidenceQuote,
      })}-${buildSpanKey({
        sourceType: "client_message",
        messageId: msgB.id,
        answerId: null,
        start: matchB.evidenceStart,
        end: matchB.evidenceEnd,
        quote: matchB.evidenceQuote,
      })}`;

    pushFinding({
      topicKey: aiTopicKey,
      category: cand.category,
      subtype,
      title: cand.title,
      explanation: cand.explanation,
      impactSummary:
        cand.impactSummary?.trim() ||
        "Unresolved conflicting instructions risk rework unless clarified before build.",
      severity: cand.severity,
      suggestedQuestion:
        cand.suggestedQuestion?.trim() ||
        `Please clarify which requirement applies: "${matchA.evidenceQuote}" or "${matchB.evidenceQuote}".`,
      detectionMethod: "ai",
      a: {
        sourceType: "client_message",
        messageId: msgA.id,
        answerId: null,
        sourceSequence: msgA.sequenceNumber,
        sourceLabel: msgA.label,
        relevantSourceRequirementId: cand.affectedRequirementId ?? null,
        quote: matchA.evidenceQuote,
        start: matchA.evidenceStart,
        end: matchA.evidenceEnd,
      },
      b: {
        sourceType: "client_message",
        messageId: msgB.id,
        answerId: null,
        sourceSequence: msgB.sequenceNumber,
        sourceLabel: msgB.label,
        relevantSourceRequirementId: cand.affectedRequirementId ?? null,
        quote: matchB.evidenceQuote,
        start: matchB.evidenceStart,
        end: matchB.evidenceEnd,
      },
    });
  }

  const status: ConflictDetectionStatus = semanticAnalysisFailed ? "partial" : "complete";
  if (semanticAnalysisFailed) {
    warnings.push(
      "Partial conflict analysis: semantic AI conflict review did not complete; showing verified rule-based findings only."
    );
  }
  if (rejectedAiCandidates > 0) {
    warnings.push(
      `Filtered out ${rejectedAiCandidates} ungrounded or non-conflicting AI conflict candidate(s) whose quotes did not verify.`
    );
  }

  return {
    contradictions: findings,
    status,
    rejectedAiCandidates,
    warnings,
  };
}

/**
 * Reconstructs rich workspace contradiction presentation fields from a Phase 13.1
 * persisted DB record while respecting stored metadata/resolution audit values.
 */
export function toWorkspaceContradictionItem(
  record: RequirementContradictionRecord
): WorkspaceContradictionItem {
  const rv = record.resolutionValue ?? {};
  const metaSubtype =
    typeof rv.subtype === "string"
      ? (rv.subtype as ContradictionSubtype)
      : inferSubtypeFromCategory(record.category, record.title);
  const impactSummary =
    typeof rv.impactSummary === "string" && rv.impactSummary.trim().length > 0
      ? rv.impactSummary
      : "Conflicting client instructions affect project scope or implementation decisions until confirmed.";
  const severityReason =
    typeof rv.severityReason === "string" && rv.severityReason.trim().length > 0
      ? rv.severityReason
      : buildSeverityReason(record.severity, metaSubtype);
  const suggestedQuestion =
    typeof rv.suggestedQuestion === "string" && rv.suggestedQuestion.trim().length > 0
      ? rv.suggestedQuestion
      : buildDefaultQuestionFromRecord(record);

  return {
    id: record.id,
    dedupeKey: record.dedupeKey,
    affectedRequirementId: record.affectedRequirementId,
    affectedSourceRequirementId: record.affectedSourceRequirementId,
    category: record.category,
    subtype: metaSubtype,
    title: record.title,
    explanation: record.explanation,
    impactSummary,
    severity: record.severity,
    severityReason,
    suggestedQuestion,
    detectionMethod: record.detectionMethod,
    detectedAt: record.detectedAt,
    detectedScopeRevision: record.detectedScopeRevision,
    resolutionStatus: record.resolutionStatus,
    resolutionAction: record.resolutionAction,
    resolutionExplanation: record.resolutionExplanation,
    resolutionValue: record.resolutionValue,
    resolvedAt: record.resolvedAt,
    resolvedBy: record.resolvedBy,
    linkedQuestionId:
      typeof rv.linkedQuestionId === "string" ? rv.linkedQuestionId : null,
    evidence: record.evidence.map((ev) => ({
      id: ev.id,
      role: ev.role,
      sourceType: ev.sourceType,
      messageId: ev.messageId,
      answerId: ev.answerId,
      requirementEvidenceId: ev.requirementEvidenceId,
      relevantRequirementId: ev.relevantRequirementId,
      relevantSourceRequirementId: ev.relevantSourceRequirementId,
      sourceSequence: ev.sourceSequence,
      sourceLabel: ev.sourceLabel,
      evidenceQuote: ev.evidenceQuote,
      evidenceStart: ev.evidenceStart,
      evidenceEnd: ev.evidenceEnd,
      sortOrder: ev.sortOrder,
    })),
  };
}

function inferSubtypeFromCategory(
  category: ContradictionCategory,
  title: string
): ContradictionSubtype {
  const lower = title.toLowerCase();
  if (lower.includes("page") || lower.includes("screen") || lower.includes("count")) {
    return "numerical_constraint";
  }
  if (lower.includes("theme") || lower.includes("dark") || lower.includes("light")) {
    return "design";
  }
  if (lower.includes("android") || lower.includes("ios") || lower.includes("platform")) {
    return "platform";
  }
  switch (category) {
    case "timeline":
      return "deadline";
    case "budget":
      return "budget";
    case "content_ownership":
      return "ownership";
    case "technical_requirements":
      return "technical_constraint";
    case "project_scope":
      return "inclusion_exclusion";
    default:
      return "feature";
  }
}

function buildDefaultQuestionFromRecord(
  record: RequirementContradictionRecord
): string {
  const first = record.evidence[0]?.evidenceQuote ?? "";
  const second = record.evidence[1]?.evidenceQuote ?? "";
  if (first && second) {
    return `Please confirm which requirement applies: "${first}" or "${second}"?`;
  }
  return `Can you clarify the conflicting instructions regarding ${record.title.toLowerCase()}?`;
}
