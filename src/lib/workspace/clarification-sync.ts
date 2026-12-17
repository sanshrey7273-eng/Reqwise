import type { ProjectBrief, Requirement } from "@/types/analysis";
import type {
  ApprovedClarificationContext,
  BriefFieldKey,
  WorkspaceQuestion,
} from "@/types/workspace";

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
export function synchronizeApprovedClarifications(params: {
  requirements: Requirement[];
  brief: ProjectBrief;
  editedBriefFields: BriefFieldKey[];
  questions: WorkspaceQuestion[];
  approvedClarifications?: ApprovedClarificationContext[];
  disputedIds?: Set<string>;
}): SynchronizedClarificationResult {
  const {
    requirements,
    brief,
    editedBriefFields,
    questions,
    approvedClarifications = [],
    disputedIds = new Set<string>(),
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
        const desc = `${req.title}: ${req.description}`;
        const normTitle = normalizeTokenKey(req.title);
        const alreadyPresent = cleanedDesign.some((existing) =>
          normalizeTokenKey(existing).includes(normTitle)
        );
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
    field: "timeline" | "contentOwnership" | "responsibilities" | "acceptanceCriteria";
    category: Requirement["category"];
    label: string;
  }> = [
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

  for (const pair of stringSyncPairs) {
    const confirmed = confirmedByCategory.get(pair.category) ?? [];
    const open = openReqsByCategory.get(pair.category) ?? [];
    const currentValue = nextBrief[pair.field];

    if (confirmed.length > 0 && open.length === 0) {
      const synthesized = confirmed
        .map((r) => `${r.title}: ${r.description}`)
        .join("; ");
      if (!editedSet.has(pair.field)) {
        if (isPlaceholderOrStaleLine(currentValue)) {
          removedStalePlaceholderCount += 1;
          nextBrief[pair.field] = synthesized;
        }
      } else if (isPlaceholderOrStaleLine(currentValue)) {
        manualConflictWarnings.push(
          `Manually edited ${pair.label} still reads "${currentValue}", which appears outdated after confirmed approvals.`
        );
      }
    }
  }

  // Confirmed Scope: add clarified confirmed items if not already present (when unedited)
  if (!editedSet.has("confirmedScope")) {
    const cleanedScope = nextBrief.confirmedScope.filter((item) => {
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
        req.category === "exclusions"
      ) {
        continue;
      }
      const norm = normalizeTokenKey(req.title);
      if (
        norm &&
        !cleanedScope.some((existing) => normalizeTokenKey(existing).includes(norm))
      ) {
        cleanedScope.push(req.title);
      }
    }
    nextBrief.confirmedScope = cleanedScope;
  }

  // Open Decisions: remove resolved items whose requirement or category is now confirmed & uncontested
  if (!editedSet.has("openDecisions")) {
    const confirmedTitles = Array.from(confirmedReqById.values()).map((r) =>
      normalizeTokenKey(r.title)
    );
    const resolvedCategoryMatchers: Array<{
      category: Requirement["category"];
      pattern: RegExp;
    }> = [
      { category: "timeline", pattern: /\b(timeline|launch|go-?live|schedule|target date|deadline)\b/i },
      { category: "design", pattern: /\b(design|brand|style|visual|theme|ui|mockup)\b/i },
      { category: "content_ownership", pattern: /\b(content|copy|photo|image|asset|ownership)\b/i },
      { category: "acceptance_criteria", pattern: /\b(acceptance|sign-?off|uat|launch criteria)\b/i },
      { category: "budget", pattern: /\b(budget|cost|pricing|cap)\b/i },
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

    nextBrief.openDecisions = nextBrief.openDecisions.filter((decision) => {
      const normDec = normalizeTokenKey(decision);
      if (!normDec || isPlaceholderOrStaleLine(decision)) {
        removedStalePlaceholderCount += 1;
        return false;
      }
      const matchedConfirmed = confirmedTitles.some(
        (t) => t.length >= 6 && normDec.includes(t)
      );
      const matchedResolvedCategory = resolvedCategoryMatchers.some(
        (m) => resolvedCategories.has(m.category) && m.pattern.test(decision)
      );
      if (matchedConfirmed || matchedResolvedCategory) {
        removedStalePlaceholderCount += 1;
        return false;
      }
      return true;
    });
  }

  return {
    brief: nextBrief,
    filteredQuestions,
    resolvedQuestionCount,
    removedStalePlaceholderCount,
    manualConflictWarnings,
  };
}
