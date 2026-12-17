import type { ProjectBrief, Requirement } from "@/types/analysis";
import type { WorkspaceContradictionItem } from "@/types/contradiction";
import type {
  ApprovedClarificationContext,
  BriefFieldKey,
  WorkspaceQuestion,
} from "@/types/workspace";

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

const DIGITS_TO_WORDS: Record<string, string> = {
  "1": "one",
  "2": "two",
  "3": "three",
  "4": "four",
  "5": "five",
  "6": "six",
  "7": "seven",
  "8": "eight",
  "9": "nine",
  "10": "ten",
};

export function extractPageCountDigits(text: string): string[] {
  const nums: string[] = [];
  for (const m of text.matchAll(
    /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)[\s-]+pages?\b|\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)-page\b/gi
  )) {
    const raw = (m[1] ?? m[2] ?? "").toLowerCase();
    nums.push(NUMBER_WORDS_TO_DIGITS[raw] ?? raw);
  }
  return Array.from(new Set(nums));
}

export function extractRemovedPageTokensFromText(text: string): string[] {
  const removed: string[] = [];
  const matches = text.matchAll(
    /\b(?:remove|drop|exclude|without)\s+([a-z0-9\s,&/-]{3,60}?)(?:\s+pages?\b|[.;]|$)/gi
  );
  for (const m of matches) {
    const parts = (m[1] ?? "")
      .split(/\band\b|,/i)
      .map((s) => normalizeTokenKey(s))
      .filter((s) => s.length >= 4 && !/^(?:unrelated|approved|other|remaining)$/.test(s));
    removed.push(...parts);
  }
  return Array.from(new Set(removed));
}

export function reconcilePageCountInAcceptanceText(
  text: string,
  targetDigit: string,
  oldDigits: string[],
  extraRemovedPhrases: string[] = []
): string {
  if (!text.trim() || oldDigits.length === 0) return text;
  const targetWord = DIGITS_TO_WORDS[targetDigit] ?? targetDigit;
  let updated = text;
  for (const oldDigit of oldDigits) {
    if (oldDigit === targetDigit) continue;
    const oldWord = DIGITS_TO_WORDS[oldDigit] ?? oldDigit;
    updated = updated
      .replace(
        new RegExp(`\\b(?:${oldDigit}|${oldWord})\\s+(?:approved\\s+)?pages\\b`, "gi"),
        `${targetWord} approved pages`
      )
      .replace(
        new RegExp(`\\b(?:${oldDigit}|${oldWord})-page\\b`, "gi"),
        `${targetWord}-page`
      );
  }
  for (const removedPhrase of extraRemovedPhrases) {
    updated = updated.replace(
      new RegExp(
        `,?\\s*(?:including|and)?\\s*\\b${removedPhrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
        "gi"
      ),
      ""
    );
  }
  return updated.replace(/\s{2,}/g, " ").trim();
}

export function syncResolvedPageCountAcrossAcceptance(
  text: string,
  requirements: Requirement[],
  contradictions: WorkspaceContradictionItem[] = [],
  extraRemovedPhrases: string[] = []
): string {
  if (!text.trim() || isPlaceholderOrStaleLine(text)) return text;

  const hasOpenPageConflict = contradictions.some(
    (c) =>
      c.resolutionStatus === "open" &&
      c.subtype === "numerical_constraint" &&
      /\bpages?\b/i.test(`${c.title} ${c.explanation ?? ""}`)
  );
  if (hasOpenPageConflict) return text;

  const resolvedPageConflict = contradictions.find(
    (c) =>
      c.resolutionStatus === "resolved" &&
      c.subtype === "numerical_constraint" &&
      /\bpages?\b/i.test(c.title)
  );
  const pageReq = requirements.find(
    (r) =>
      r.status === "confirmed" &&
      (r.category === "pages" || r.category === "scope") &&
      extractPageCountDigits(`${r.title} ${r.description} ${r.evidenceQuote ?? ""}`).length > 0 &&
      (r.provenanceType === "human_edit" ||
        Boolean(resolvedPageConflict) ||
        /\bremove\b|\bdrop\b/i.test(`${r.title} ${r.description} ${r.evidenceQuote ?? ""}`))
  );

  const resolvedFinalText =
    typeof resolvedPageConflict?.resolutionValue?.finalRequirementText === "string"
      ? resolvedPageConflict.resolutionValue.finalRequirementText
      : "";
  const sourceText =
    resolvedFinalText ||
    (pageReq ? `${pageReq.title} ${pageReq.description} ${pageReq.evidenceQuote ?? ""}` : "");
  if (!sourceText) return text;

  const targetCounts = extractPageCountDigits(sourceText);
  if (targetCounts.length !== 1) return text;
  const targetDigit = targetCounts[0]!;

  const existingCounts = extractPageCountDigits(text).filter((d) => d !== targetDigit);
  if (existingCounts.length === 0 && extraRemovedPhrases.length === 0) {
    return text;
  }

  const combinedRemoved = Array.from(
    new Set([
      ...extraRemovedPhrases,
      ...extractRemovedPageTokensFromText(sourceText),
    ])
  );
  return reconcilePageCountInAcceptanceText(
    text,
    targetDigit,
    existingCounts,
    combinedRemoved
  );
}

export function extractFunctionalClausesFromScopeText(text: string): string[] {
  const cleaned = text
    .replace(/\s*All other unrelated approved requirements remain unchanged\.?/gi, "")
    .trim();
  if (!cleaned) return [];
  const clauses: string[] = [];
  const sentences = cleaned
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  for (const s of sentences) {
    if (/^\s*(?:remove|drop|exclude|without)\b/i.test(s)) continue;
    if (
      /\b(?:enquiry\s+form|contact\s+form|business\s+email|email\s+delivery|booking|search|filter|portal|dashboard|cart|checkout|authentication|newsletter)\b/i.test(
        s
      )
    ) {
      const normalized = s
        .replace(/^(?:retain|keep|include)\s+(?:the\s+)?/i, "")
        .replace(/^[a-z]/, (c) => c.toUpperCase())
        .replace(/\.+$/, "");
      if (normalized.length >= 6) clauses.push(normalized);
    }
  }
  return clauses;
}

export function preserveExactWithinThresholdSemantics(
  text: string,
  referenceSources: Array<string | null | undefined>
): string {
  if (!text.trim()) return text;
  const combinedSource = referenceSources
    .filter((s): s is string => typeof s === "string" && s.trim().length > 0)
    .join(" ");
  if (!combinedSource) return text;

  let updated = text;
  const withinMatches = combinedSource.matchAll(
    /\bwithin\s+(\d+|two|three|four|five|six|seven|eight|nine|ten)\s+(seconds?|secs?|ms|milliseconds?|minutes?|mins?|clicks?)\b/gi
  );
  for (const m of withinMatches) {
    const qty = m[1]!;
    const unit = m[2]!;
    const unitSingular = unit.replace(/s$/i, "");
    const unitEsc = unitSingular.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    updated = updated.replace(
      new RegExp(
        `\\b(?:under|below|less\\s+than)\\s+${qty}[\\s-]+${unitEsc}s?\\b`,
        "gi"
      ),
      `within ${qty} ${unit}`
    );
  }
  return updated.replace(/\s{2,}/g, " ").trim();
}

const CONCRETE_DETAIL_RE =
  /\b(?:\d+[\s-]?day\b|five\s+days?|within\s+\d+\s+seconds?|broadband|two\s+clicks?|managing\s+director|30-day)\b/i;

function textNeedsQuoteDetailEnrichment(
  summaryText: string,
  evidenceQuote: string | null | undefined
): boolean {
  if (!evidenceQuote) return false;
  const trimmedQuote = evidenceQuote.trim();
  if (!trimmedQuote || !CONCRETE_DETAIL_RE.test(trimmedQuote)) return false;
  // Check if any concrete detail token present in evidenceQuote was dropped from summaryText
  const checks = [
    { re: /\b30[\s-]?day\b/i, token: "30-day" },
    { re: /\bfive\s+days?\b|\b5\s+days?\b/i, token: "testing" },
    { re: /\bbroadband\b/i, token: "broadband" },
    { re: /\btwo\s+clicks?\b|\b2\s+clicks?\b/i, token: "click" },
  ];
  return checks.some((c) => c.re.test(trimmedQuote) && !c.re.test(summaryText));
}

const PLACEHOLDER_LINE_PATTERNS: RegExp[] = [
  /^(?:to be confirmed|tbd|n\/a|none|pending|pending confirmation|to be clarified|unknown)\.?$/i,
  /\b(?:style guide pending confirmation|specific design references and visual guidelines are to be confirmed|the exact launch date is to be confirmed|exact constraint details to be confirmed|to be confirmed(?:\s*[-—–].*)?)\b/i,
  /\bpending confirmation\b/i,
  /\bto be confirmed\b/i,
];

export function isPlaceholderOrStaleLine(
  value: string | null | undefined
): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  return PLACEHOLDER_LINE_PATTERNS.some((pattern) => pattern.test(trimmed));
}

function normalizeTokenKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f]+/g, " ")
    .trim();
}

export interface SynchronizedClarificationResult {
  brief: ProjectBrief;
  filteredQuestions: WorkspaceQuestion[];
  resolvedQuestionCount: number;
  removedStalePlaceholderCount: number;
  manualConflictWarnings: string[];
}

/**
 * Synchronizes an analysis snapshot cleanly against confirmed requirements (including
 * approved client clarification answers) without silently overwriting manual team edits.
 */
function formatDistinctRequirementEntry(title: string, description: string): string {
  const cleanTitle = title.trim();
  const cleanDesc = description.trim();
  if (!cleanDesc) return cleanTitle;
  const normTitle = normalizeTokenKey(cleanTitle);
  const normDesc = normalizeTokenKey(cleanDesc);
  if (!normTitle || normDesc === normTitle || normDesc.startsWith(normTitle)) {
    return cleanDesc;
  }
  if (normTitle.includes(normDesc)) {
    return cleanTitle;
  }
  return `${cleanTitle}: ${cleanDesc}`;
}

export function synchronizeApprovedClarifications(params: {
  requirements: Requirement[];
  brief: ProjectBrief;
  editedBriefFields: BriefFieldKey[];
  questions: WorkspaceQuestion[];
  approvedClarifications?: ApprovedClarificationContext[];
  disputedIds?: Set<string>;
  contradictions?: WorkspaceContradictionItem[];
}): SynchronizedClarificationResult {
  const {
    requirements,
    brief,
    editedBriefFields,
    questions,
    approvedClarifications = [],
    disputedIds = new Set<string>(),
    contradictions = [],
  } = params;

  const editedSet = new Set<BriefFieldKey>(editedBriefFields);
  const manualConflictWarnings: string[] = [];
  let removedStalePlaceholderCount = 0;

  // 1. Identify all resolved / approved questions & confirmed requirement IDs from clarification approvals
  const approvedQuestionIds = new Set<string>();
  const approvedQuestionTexts = new Set<string>();
  const approvedReqIds = new Set<string>();

  for (const item of approvedClarifications) {
    if (item.stableQuestionId) {
      approvedQuestionIds.add(item.stableQuestionId);
    }
    const qNorm = normalizeTokenKey(item.questionText);
    if (qNorm) {
      approvedQuestionTexts.add(qNorm);
    }
    if (item.targetSourceRequirementId) {
      approvedReqIds.add(item.targetSourceRequirementId);
    }
  }

  const confirmedReqById = new Map<string, Requirement>();
  const confirmedByCategory = new Map<Requirement["category"], Requirement[]>();
  const openReqsByCategory = new Map<Requirement["category"], Requirement[]>();
  const disputedCategories = new Set<Requirement["category"]>();

  for (const req of requirements) {
    if (disputedIds.has(req.id)) {
      disputedCategories.add(req.category);
      continue;
    }
    if (req.status === "confirmed") {
      confirmedReqById.set(req.id, req);
      const list = confirmedByCategory.get(req.category) ?? [];
      list.push(req);
      confirmedByCategory.set(req.category, list);
      if (req.provenanceType === "clarification_answer") {
        approvedReqIds.add(req.id);
      }
    } else {
      const list = openReqsByCategory.get(req.category) ?? [];
      list.push(req);
      openReqsByCategory.set(req.category, list);
    }
  }

  const filteredQuestions: WorkspaceQuestion[] = [];
  let resolvedQuestionCount = 0;

  for (const q of questions) {
    const stableId = q.stableQuestionId ?? q.id;
    const normQ = normalizeTokenKey(q.question);
    const linkedConfirmed = confirmedReqById.get(q.requirementId);
    const isLinkedClarifiedConfirmed = Boolean(
      linkedConfirmed &&
        (linkedConfirmed.provenanceType === "clarification_answer" ||
          approvedReqIds.has(q.requirementId))
    );

    if (
      approvedQuestionIds.has(stableId) ||
      approvedQuestionIds.has(q.id) ||
      approvedQuestionTexts.has(normQ) ||
      isLinkedClarifiedConfirmed
    ) {
      resolvedQuestionCount += 1;
      continue;
    }

    filteredQuestions.push(q);
  }

  // 2. Synchronize Brief fields cleanly against newly confirmed / approved requirements
  const nextBrief: ProjectBrief = {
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

  // Design Requirements: strip obsolete unedited placeholder lines once a design req is confirmed
  const confirmedDesign = confirmedByCategory.get("design") ?? [];
  const openDesign = openReqsByCategory.get("design") ?? [];
  if (confirmedDesign.length > 0 && openDesign.length === 0) {
    if (!editedSet.has("designRequirements")) {
      const cleanedDesign: string[] = [];
      for (const line of nextBrief.designRequirements) {
        if (isPlaceholderOrStaleLine(line)) {
          removedStalePlaceholderCount += 1;
          continue;
        }
        cleanedDesign.push(line);
      }
      for (const req of confirmedDesign) {
        const desc = formatDistinctRequirementEntry(req.title, req.description);
        const normTitle = normalizeTokenKey(req.title);
        const normDesc = normalizeTokenKey(req.description);
        const normEntry = normalizeTokenKey(desc);
        const alreadyPresent = cleanedDesign.some((existing) => {
          const exNorm = normalizeTokenKey(existing);
          return (
            (normTitle && exNorm.includes(normTitle)) ||
            (normDesc && (exNorm.includes(normDesc) || normDesc.includes(exNorm))) ||
            (normEntry && (exNorm.includes(normEntry) || normEntry.includes(exNorm)))
          );
        });
        if (!alreadyPresent) {
          cleanedDesign.push(desc);
        }
      }
      nextBrief.designRequirements = cleanedDesign;
    } else if (
      nextBrief.designRequirements.some((line) => isPlaceholderOrStaleLine(line))
    ) {
      manualConflictWarnings.push(
        "Manually edited Design Requirements still include pending-confirmation phrasing even though design requirements have confirmed approvals."
      );
    }
  }

  // Single-string brief fields tied to clarification-resolvable categories
  const stringSyncPairs: Array<{
    field:
      | "objective"
      | "timeline"
      | "contentOwnership"
      | "responsibilities"
      | "acceptanceCriteria";
    category: Requirement["category"];
    label: string;
  }> = [
    { field: "objective", category: "objective", label: "Objective" },
    { field: "timeline", category: "timeline", label: "Timeline" },
    {
      field: "contentOwnership",
      category: "content_ownership",
      label: "Content Ownership",
    },
    {
      field: "responsibilities",
      category: "responsibilities",
      label: "Responsibilities",
    },
    {
      field: "acceptanceCriteria",
      category: "acceptance_criteria",
      label: "Acceptance Criteria",
    },
  ];

  const openContradictions = contradictions.filter(
    (c) => c.resolutionStatus === "open"
  );
  const disputedRequirements = requirements.filter((r) => disputedIds.has(r.id));
  const openConflictPhrases = new Set<string>();
  for (const r of disputedRequirements) {
    if (r.title) openConflictPhrases.add(normalizeTokenKey(r.title));
    if (r.evidenceQuote) openConflictPhrases.add(normalizeTokenKey(r.evidenceQuote));
  }
  for (const c of openContradictions) {
    openConflictPhrases.add(normalizeTokenKey(c.title));
    for (const ev of c.evidence) {
      if (ev.evidenceQuote) openConflictPhrases.add(normalizeTokenKey(ev.evidenceQuote));
    }
  }
  const textTouchesOpenConflict = (candidate: string): boolean => {
    if (openContradictions.length === 0) return false;
    const norm = normalizeTokenKey(candidate);
    if (!norm) return false;
    for (const phrase of openConflictPhrases) {
      if (phrase.length >= 8 && (norm.includes(phrase) || phrase.includes(norm))) {
        return true;
      }
    }
    const touchesTopic = (testRe: RegExp) =>
      openContradictions.some((c) =>
        testRe.test(`${c.title} ${c.explanation} ${c.evidence.map((e) => e.evidenceQuote).join(" ")}`)
      ) && testRe.test(candidate);
    return (
      touchesTopic(/\b(?:login|customer\s+account|user\s+account|authentication)\b/i) ||
      touchesTopic(/\b(?:payment|payments|stripe|paypal|checkout|razorpay)\b/i) ||
      touchesTopic(/\b(?:\d+|one|two|three|four|five|six)\s+pages?\b/i) ||
      touchesTopic(/\b(?:january|december|launch\s+date|deadline|delivery\s+date)\b/i)
    );
  };

  for (const pair of stringSyncPairs) {
    const confirmed = confirmedByCategory.get(pair.category) ?? [];
    const open = openReqsByCategory.get(pair.category) ?? [];
    const currentValue = nextBrief[pair.field];
    const openConflictInCategory =
      disputedCategories.has(pair.category) ||
      (pair.field === "timeline" &&
        openContradictions.some((c) => c.subtype === "deadline"));

    if (openConflictInCategory && !editedSet.has(pair.field)) {
      if (pair.field === "timeline" && currentValue && !/^pending conflict resolution/i.test(currentValue)) {
        nextBrief.timeline = `Pending conflict resolution — ${currentValue}`;
      }
      continue;
    }

    if (confirmed.length > 0 && open.length === 0) {
      const synthesized = confirmed
        .map((r) => {
          const entry = formatDistinctRequirementEntry(r.title, r.description);
          if (
            r.provenanceType === "clarification_answer" &&
            r.evidenceQuote &&
            textNeedsQuoteDetailEnrichment(entry, r.evidenceQuote)
          ) {
            return r.evidenceQuote.trim();
          }
          return entry;
        })
        .join("; ");
      const hasApprovedOrHumanUpdate = confirmed.some(
        (r) =>
          r.provenanceType === "clarification_answer" ||
          r.provenanceType === "human_edit"
      );
      if (!editedSet.has(pair.field)) {
        if (isPlaceholderOrStaleLine(currentValue)) {
          removedStalePlaceholderCount += 1;
          nextBrief[pair.field] = synthesized;
        } else if (
          confirmed.some(
            (r) =>
              r.provenanceType === "clarification_answer" &&
              textNeedsQuoteDetailEnrichment(currentValue, r.evidenceQuote)
          )
        ) {
          nextBrief[pair.field] = synthesized;
        } else if (
          pair.field === "objective" &&
          hasApprovedOrHumanUpdate &&
          synthesized
        ) {
          nextBrief.objective = synthesized;
        }
      } else if (isPlaceholderOrStaleLine(currentValue)) {
        manualConflictWarnings.push(
          `Manually edited ${pair.label} still reads "${currentValue}", which appears outdated after confirmed approvals.`
        );
      }
    }
  }

  if (nextBrief.acceptanceCriteria) {
    const quoteSources = requirements
      .filter((r) => r.category === "acceptance_criteria" || r.category === "constraints")
      .map((r) => r.evidenceQuote);
    if (!editedSet.has("acceptanceCriteria")) {
      nextBrief.acceptanceCriteria = preserveExactWithinThresholdSemantics(
        syncResolvedPageCountAcrossAcceptance(
          nextBrief.acceptanceCriteria,
          requirements,
          contradictions
        ),
        quoteSources
      );
    }
  }

  // Confirmed Scope & Functional Requirements: add clarified/resolved confirmed items & withhold active disputes
  const confirmedClarifiedItems = requirements.filter(
    (req) =>
      !disputedIds.has(req.id) &&
      req.status === "confirmed" &&
      (req.provenanceType === "clarification_answer" ||
        req.provenanceType === "human_edit") &&
      req.category !== "exclusions"
  );

  if (!editedSet.has("confirmedScope")) {
    const cleanedScope = nextBrief.confirmedScope
      .map((item) =>
        item
          .replace(/\s*All other unrelated approved requirements remain unchanged\.?/gi, "")
          .trim()
      )
      .filter((item) => {
        if (!item || isPlaceholderOrStaleLine(item)) {
          removedStalePlaceholderCount += 1;
          return false;
        }
        return !textTouchesOpenConflict(item);
      });
    for (const req of confirmedClarifiedItems) {
      if (
        req.category !== "pages" &&
        req.category !== "scope" &&
        req.category !== "project_type" &&
        req.category !== "features"
      ) {
        continue;
      }
      const cleanReqTitle = req.title
        .replace(/\s*All other unrelated approved requirements remain unchanged\.?/gi, "")
        .trim();
      const norm = normalizeTokenKey(cleanReqTitle);
      if (
        norm &&
        !cleanedScope.some((existing) => normalizeTokenKey(existing).includes(norm))
      ) {
        cleanedScope.push(cleanReqTitle);
      }
    }
    nextBrief.confirmedScope = cleanedScope;
  }

  const hasOnlyEmptyOrPlaceholderFunc =
    nextBrief.functionalRequirements.length === 0 ||
    nextBrief.functionalRequirements.every((item) => isPlaceholderOrStaleLine(item));

  if (!editedSet.has("functionalRequirements") || hasOnlyEmptyOrPlaceholderFunc) {
    const cleanedFunc = nextBrief.functionalRequirements.filter((item) => {
      if (isPlaceholderOrStaleLine(item)) {
        removedStalePlaceholderCount += 1;
        return false;
      }
      return !textTouchesOpenConflict(item);
    });
    const addUniqueFunctional = (entry: string) => {
      const cleanEntry = entry
        .replace(/\s*All other unrelated approved requirements remain unchanged\.?/gi, "")
        .trim();
      const normEntry = normalizeTokenKey(cleanEntry);
      if (
        normEntry &&
        !cleanedFunc.some((existing) => {
          const exNorm = normalizeTokenKey(existing);
          return exNorm.includes(normEntry) || normEntry.includes(exNorm);
        })
      ) {
        cleanedFunc.push(cleanEntry);
      }
    };
    for (const req of requirements) {
      if (disputedIds.has(req.id) || req.status !== "confirmed") continue;
      if (req.category === "features") {
        addUniqueFunctional(formatDistinctRequirementEntry(req.title, req.description));
      } else if (req.category === "scope" || req.category === "pages") {
        const directClauses = extractFunctionalClausesFromScopeText(
          `${req.title}. ${req.description}`
        );
        if (directClauses.length > 0) {
          for (const clause of directClauses) addUniqueFunctional(clause);
        } else if (req.evidenceQuote) {
          for (const clause of extractFunctionalClausesFromScopeText(req.evidenceQuote)) {
            addUniqueFunctional(clause);
          }
        }
      }
    }
    if (cleanedFunc.length > 0 || !editedSet.has("functionalRequirements")) {
      nextBrief.functionalRequirements = cleanedFunc;
    }
  }

  if (!editedSet.has("constraintsAndExclusions")) {
    const cleanedConstraints = nextBrief.constraintsAndExclusions.filter((item) => {
      if (isPlaceholderOrStaleLine(item)) {
        removedStalePlaceholderCount += 1;
        return false;
      }
      return true;
    });
    for (const req of requirements) {
      if (
        disputedIds.has(req.id) ||
        req.status !== "confirmed" ||
        req.provenanceType !== "clarification_answer" ||
        (req.category !== "exclusions" &&
          req.category !== "constraints" &&
          req.category !== "budget")
      ) {
        continue;
      }
      const cleanedTitle = req.title
        .trim()
        .replace(/^exclud(?:ed\s*[—:-]\s*|e\s+)/i, "");
      const formattedExclusionTitle = cleanedTitle
        ? cleanedTitle.charAt(0).toUpperCase() + cleanedTitle.slice(1)
        : req.title;
      const entry =
        req.category === "exclusions"
          ? `Excluded — ${formattedExclusionTitle}`
          : `${req.title}: ${req.description}`;
      const norm = normalizeTokenKey(req.title);
      if (
        norm &&
        !cleanedConstraints.some((existing) =>
          normalizeTokenKey(existing).includes(norm)
        )
      ) {
        cleanedConstraints.push(entry);
      }
    }
    nextBrief.constraintsAndExclusions = cleanedConstraints;
  }

  // Open Decisions: remove resolved items & clearly list open conflicts when not manually edited
  if (!editedSet.has("openDecisions")) {
    const confirmedTitles = Array.from(confirmedReqById.values()).map((r) =>
      normalizeTokenKey(r.title)
    );
    const resolvedCategoryMatchers: Array<{
      category: Requirement["category"];
      pattern: RegExp;
    }> = [
      { category: "objective", pattern: /\b(objective|business goal|purpose|primary goal)\b/i },
      { category: "pages", pattern: /\b(page|pages|specific website pages|screen|screens|navigation structure)\b/i },
      { category: "scope", pattern: /\b(scope|simple|feature scope|included pages)\b/i },
      { category: "timeline", pattern: /\b(timeline|timeframe|fast delivery|quickly|launch|go-?live|schedule|target date|deadline|asap)\b/i },
      { category: "design", pattern: /\b(design|brand|style|visual|theme|ui|mockup|modern|clean|professional|user-?friendly|minimalist|sleek)\b/i },
      { category: "content_ownership", pattern: /\b(content|copy|photo|image|asset|ownership|branding assets)\b/i },
      { category: "responsibilities", pattern: /\b(responsibilit|hosting|domain|dns|ssl|deployment|maintenance)\b/i },
      { category: "acceptance_criteria", pattern: /\b(acceptance|sign-?off|uat|launch criteria|definition of done|final approval)\b/i },
      { category: "budget", pattern: /\b(budget|cost|pricing|cap)\b/i },
      { category: "constraints", pattern: /\b(user-?friendly|usability|intuitive|navigation|accessible|accessibility|performance|security)\b/i },
    ];
    const resolvedCategories = new Set(
      resolvedCategoryMatchers
        .filter(
          (m) =>
            !disputedCategories.has(m.category) &&
            (confirmedByCategory.get(m.category)?.length ?? 0) > 0 &&
            (openReqsByCategory.get(m.category)?.length ?? 0) === 0
        )
        .map((m) => m.category)
    );
    const approvedReqIdLookup = new Set<string>(approvedReqIds);

    nextBrief.openDecisions = nextBrief.openDecisions.filter((decision) => {
      const normDec = normalizeTokenKey(decision);
      if (!normDec || isPlaceholderOrStaleLine(decision)) {
        removedStalePlaceholderCount += 1;
        return false;
      }
      if (/^\[conflict\s+pending\]/i.test(decision)) {
        return openContradictions.some((c) =>
          normDec.includes(normalizeTokenKey(c.title))
        );
      }
      const matchedConfirmed = confirmedTitles.some(
        (t) => t.length >= 6 && (normDec.includes(t) || t.includes(normDec))
      );
      const matchedResolvedCategory = resolvedCategoryMatchers.some(
        (m) => resolvedCategories.has(m.category) && m.pattern.test(decision)
      );
      const matchedClarifiedTopic = requirements.some(
        (r) =>
          !disputedIds.has(r.id) &&
          r.status === "confirmed" &&
          approvedReqIdLookup.has(r.id) &&
          resolvedCategoryMatchers.some(
            (m) => m.category === r.category && m.pattern.test(decision)
          ) &&
          (openReqsByCategory.get(r.category)?.length ?? 0) === 0
      );
      if (matchedConfirmed || matchedResolvedCategory || matchedClarifiedTopic) {
        removedStalePlaceholderCount += 1;
        return false;
      }
      return true;
    });

    for (const c of openContradictions) {
      const conflictLine = `[CONFLICT PENDING] ${c.title}: ${c.suggestedQuestion || c.explanation}`;
      const normConflict = normalizeTokenKey(c.title);
      if (
        normConflict &&
        !nextBrief.openDecisions.some((d) =>
          normalizeTokenKey(d).includes(normConflict)
        )
      ) {
        nextBrief.openDecisions.unshift(conflictLine);
      }
    }
  }

  return {
    brief: nextBrief,
    filteredQuestions,
    resolvedQuestionCount,
    removedStalePlaceholderCount,
    manualConflictWarnings,
  };
}
