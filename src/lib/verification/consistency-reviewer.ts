import { detectExplicitExclusions, isSubjectExcluded } from "@/lib/verification/ambiguity-detector";
import type {
  ClarificationQuestion,
  DeliverableItem,
  Requirement,
} from "@/types/analysis";

export interface ConsistencyReviewResult {
  requirements: Requirement[];
  deliverables: DeliverableItem[];
  clarificationQuestions: ClarificationQuestion[];
  warnings: string[];
}

function normalizeWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2);
}

function topicsOverlap(a: string, b: string): boolean {
  const wordsA = new Set(normalizeWords(a));
  const wordsB = new Set(normalizeWords(b));
  if (wordsA.size === 0 || wordsB.size === 0) return false;
  let shared = 0;
  for (const w of wordsA) {
    if (wordsB.has(w)) shared += 1;
  }
  return shared / Math.min(wordsA.size, wordsB.size) >= 0.75;
}

/**
 * Lightweight deterministic consistency audit across requirements, deliverables,
 * and clarification questions without extra LLM calls.
 */
export function reviewAnalysisConsistency(params: {
  originalRequest: string;
  requirements: Requirement[];
  deliverables: DeliverableItem[];
  clarificationQuestions: ClarificationQuestion[];
}): ConsistencyReviewResult {
  const warnings: string[] = [];
  const exclusions = detectExplicitExclusions(params.originalRequest);

  // 1. Enforce null evidence for missing items and check confirmed/unclear vs missing duplication
  const nonMissing = params.requirements.filter((r) => r.status !== "missing");
  const normalizedRequirements: Requirement[] = [];
  const seenKeys = new Set<string>();

  for (const rawReq of params.requirements) {
    const req: Requirement =
      rawReq.status === "missing"
        ? {
            ...rawReq,
            evidenceQuote: null,
            evidenceStart: null,
            evidenceEnd: null,
            verificationStatus: "not_applicable",
          }
        : rawReq;

    if (req.status === "missing") {
      // Never retain a missing requirement if an equivalent confirmed/unclear requirement already exists
      const coveredByConfirmedOrUnclear = nonMissing.some(
        (other) =>
          (other.category === req.category &&
            (req.category === "timeline" ||
              req.category === "pages" ||
              req.category === "content_ownership" ||
              req.category === "acceptance_criteria" ||
              topicsOverlap(other.title, req.title))) ||
          topicsOverlap(`${other.title} ${other.description}`, req.title)
      );
      if (coveredByConfirmedOrUnclear) {
        warnings.push(
          `Suppressed duplicate missing decision "${req.title}" because it is already addressed in extracted requirements.`
        );
        continue;
      }
    }

    const key = `${req.status}:${req.category}:${normalizeWords(req.title).join(" ")}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    normalizedRequirements.push(req);
  }

  const reqById = new Map(normalizedRequirements.map((r) => [r.id, r]));

  // 2. Ensure deliverables point only to valid verified confirmed non-exclusion requirements
  const validDeliverables: DeliverableItem[] = [];
  for (const item of params.deliverables) {
    const parent = reqById.get(item.requirementId);
    if (!parent) {
      warnings.push(
        `Removed deliverable "${item.title}" because linked requirement "${item.requirementId}" was unavailable.`
      );
      continue;
    }
    if (
      parent.status !== "confirmed" ||
      parent.category === "exclusions" ||
      (parent.verificationStatus !== "verified" &&
        parent.provenanceType !== "clarification_answer" &&
        parent.provenanceType !== "human_edit")
    ) {
      warnings.push(
        `Removed deliverable "${item.title}" because it was linked to a non-confirmed or excluded requirement.`
      );
      continue;
    }
    if (isSubjectExcluded(item.title, exclusions)) {
      warnings.push(
        `Blocked deliverable "${item.title}" because it matches an explicit client exclusion.`
      );
      continue;
    }
    validDeliverables.push({ ...item, isCompleted: false });
  }

  // 3. Ensure deliverables & clarification questions have unique IDs and valid unresolved parents
  const usedDelivIds = new Set<string>();
  const dedupedDeliverables: DeliverableItem[] = validDeliverables.map((d, idx) => {
    let id = d.id || `del-${idx + 1}`;
    let sfx = 2;
    while (usedDelivIds.has(id)) {
      id = `${d.id || "del"}-${sfx}`;
      sfx += 1;
    }
    usedDelivIds.add(id);
    return id === d.id ? d : { ...d, id };
  });

  const validQuestions: ClarificationQuestion[] = [];
  const seenQuestionSignatures = new Set<string>();
  const usedQuestionIds = new Set<string>();

  for (const q of params.clarificationQuestions) {
    const parent = reqById.get(q.requirementId);
    if (!parent) continue;
    if (parent.status !== "unclear" && parent.status !== "missing") continue;
    const sig = normalizeWords(q.question).join(" ");
    if (sig && seenQuestionSignatures.has(sig)) continue;
    if (sig) seenQuestionSignatures.add(sig);

    let qId = q.id || `q-${validQuestions.length + 1}`;
    let sfx = 2;
    while (usedQuestionIds.has(qId)) {
      qId = `${q.id || "q"}-${sfx}`;
      sfx += 1;
    }
    usedQuestionIds.add(qId);
    validQuestions.push(qId === q.id ? q : { ...q, id: qId });
  }

  return {
    requirements: normalizedRequirements,
    deliverables: dedupedDeliverables,
    clarificationQuestions: validQuestions,
    warnings,
  };
}
