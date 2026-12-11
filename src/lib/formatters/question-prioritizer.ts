import type {
  ClarificationPriority,
  ClarificationQuestion,
  RawModelQuestion,
  Requirement,
} from "@/types/analysis";

const PRIORITY_RANK: Record<ClarificationPriority, number> = {
  HIGH: 0,
  MEDIUM: 1,
  LOW: 2,
};

const HIGH_CATEGORIES = new Set<Requirement["category"]>([
  "scope",
  "pages",
  "features",
  "timeline",
  "acceptance_criteria",
  "objective",
]);

const MEDIUM_CATEGORIES = new Set<Requirement["category"]>([
  "content_ownership",
  "responsibilities",
  "constraints",
  "budget",
]);

export function inferQuestionPriority(
  req: Requirement
): ClarificationPriority {
  if (HIGH_CATEGORIES.has(req.category)) return "HIGH";
  if (MEDIUM_CATEGORIES.has(req.category)) return "MEDIUM";
  return "LOW";
}

function buildFallbackQuestion(req: Requirement): {
  question: string;
  reason: string;
} {
  switch (req.category) {
    case "pages":
      return {
        question: "Which specific pages or screens must be included in the initial release?",
        reason: "Defines core build scope and navigation structure.",
      };
    case "timeline":
      return {
        question: req.evidenceQuote
          ? `What exact target date or timeframe do you mean by "${req.evidenceQuote}"?`
          : "What is the target launch date or expected delivery timeline?",
        reason: "Sets a concrete delivery schedule and milestone plan.",
      };
    case "content_ownership":
      return {
        question: "Who will provide the text copy, images, and branding assets?",
        reason: "Prevents delivery delays waiting on content or media assets.",
      };
    case "responsibilities":
      return {
        question: "Who will handle domain setup, hosting/deployment, and post-launch maintenance?",
        reason: "Clarifies operational ownership before project kickoff.",
      };
    case "acceptance_criteria":
      return {
        question: "What specific criteria or sign-off checks will define the project as complete?",
        reason: "Establishes a shared definition of done.",
      };
    case "design":
      return {
        question: req.evidenceQuote
          ? `What visual style, layout references, or brand colours match "${req.evidenceQuote}"?`
          : "Do you have brand guidelines or reference examples for the visual design?",
        reason: "Aligns visual direction before design and UI work begins.",
      };
    default:
      return {
        question: `Could you clarify the exact requirements for "${req.title}"?`,
        reason: "Resolves ambiguity before implementation starts.",
      };
  }
}

function normalizeQuestionSignature(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\b(what|which|who|how|could|you|clarify|please|the|is|are|for|will|be|to|do|we)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Produces deduplicated, prioritised client questions strictly for unresolved
 * (unclear or missing) requirements.
 */
export function prioritizeClarificationQuestions(
  requirements: Requirement[],
  rawQuestions: RawModelQuestion[] = []
): ClarificationQuestion[] {
  const unresolvedById = new Map<string, Requirement>();
  for (const req of requirements) {
    if (req.status === "unclear" || req.status === "missing") {
      unresolvedById.set(req.id, req);
    }
  }

  const questions: ClarificationQuestion[] = [];
  const coveredReqIds = new Set<string>();
  const seenSignatures = new Set<string>();

  // 1. Validate and normalize model questions that target unresolved requirements.
  for (const raw of rawQuestions) {
    const targetReq = unresolvedById.get(raw.requirementId);
    if (!targetReq) continue;
    if (coveredReqIds.has(targetReq.id)) continue;

    const cleanQuestion = raw.question.trim();
    if (!cleanQuestion) continue;

    const sig = normalizeQuestionSignature(cleanQuestion);
    if (sig && seenSignatures.has(sig)) continue;

    coveredReqIds.add(targetReq.id);
    if (sig) seenSignatures.add(sig);

    questions.push({
      id: raw.id || `q-${questions.length + 1}`,
      requirementId: targetReq.id,
      question: cleanQuestion,
      priority: raw.priority || inferQuestionPriority(targetReq),
      reason: raw.reason.trim() || "Clarifies an unresolved project requirement.",
    });
  }

  // 2. Ensure every unresolved requirement (including rule-detected unclear/missing items)
  // has one concise clarification question unless a very similar question already exists.
  for (const req of unresolvedById.values()) {
    if (coveredReqIds.has(req.id)) continue;

    const fallback = buildFallbackQuestion(req);
    const sig = normalizeQuestionSignature(fallback.question);
    if (sig && seenSignatures.has(sig)) continue;

    coveredReqIds.add(req.id);
    if (sig) seenSignatures.add(sig);

    questions.push({
      id: `q-${questions.length + 1}`,
      requirementId: req.id,
      question: fallback.question,
      priority: inferQuestionPriority(req),
      reason: fallback.reason,
    });
  }

  return questions.sort(
    (a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
  );
}
