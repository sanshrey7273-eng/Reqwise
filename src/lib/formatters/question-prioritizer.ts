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
  if (
    req.id.startsWith("missing-inventory") ||
    req.id.startsWith("missing-mobile-notifications")
  ) {
    return "MEDIUM";
  }
  if (req.id.startsWith("missing-mobile-platforms")) {
    return "HIGH";
  }
  if (HIGH_CATEGORIES.has(req.category)) return "HIGH";
  if (MEDIUM_CATEGORIES.has(req.category)) return "MEDIUM";
  return "LOW";
}

function buildFallbackQuestion(req: Requirement): {
  question: string;
  reason: string;
} {
  if (req.id.startsWith("missing-product-variations")) {
    return {
      question:
        "Will your products be offered in different sizes, weights, flavours, or other selectable options?",
      reason:
        "Determines catalog pricing, option selectors, and checkout scope.",
    };
  }
  if (req.id.startsWith("missing-shipping-fulfilment")) {
    return {
      question:
        "Will customers receive their orders through shipping, local pickup, or both?",
      reason:
        "Defines delivery address flows, shipping rate rules, and checkout steps.",
    };
  }
  if (req.id.startsWith("missing-inventory")) {
    return {
      question:
        "Is stock-level or inventory tracking needed for your products?",
      reason:
        "Optional capability that avoids overselling if stock limits exist.",
    };
  }
  if (req.id.startsWith("missing-tax-refund")) {
    return {
      question:
        "What sales tax rules and order return/refund policy should apply at checkout?",
      reason:
        "Ensures payment configuration and customer policies match your business rules.",
    };
  }
  if (req.id.startsWith("missing-mobile-platforms")) {
    return {
      question: "Should the mobile app support iOS, Android, or both platforms?",
      reason:
        "Materially determines engineering stack, build timeline, and store release scope.",
    };
  }
  if (req.id.startsWith("missing-mobile-notifications")) {
    return {
      question:
        "Do users need push notifications, SMS alerts, or email reminders?",
      reason:
        "Clarifies optional notification integrations before scheduling builds.",
    };
  }

  switch (req.category) {
    case "pages":
      return {
        question:
          "Which specific pages or screens should be included in the initial release?",
        reason: "Defines core build scope and navigation structure.",
      };
    case "timeline":
      return {
        question: req.evidenceQuote
          ? `What exact calendar date or target deadline do you mean by "${req.evidenceQuote}"?`
          : "What is your target launch date or expected delivery timeline?",
        reason: "Sets a concrete delivery schedule and milestone plan.",
      };
    case "content_ownership":
      return {
        question:
          "Who will provide the written copy, photos, product details, and branding assets?",
        reason:
          "Prevents launch delays waiting on text, photography, or product data.",
      };
    case "responsibilities":
      return {
        question:
          "Who will manage domain setup, hosting/deployment, and ongoing updates after launch?",
        reason: "Clarifies operational ownership before project kickoff.",
      };
    case "acceptance_criteria":
      return {
        question:
          "What specific checks or outcomes need to work before you consider the project finished?",
        reason: "Establishes a shared, testable definition of done.",
      };
    case "design":
      return {
        question: req.evidenceQuote
          ? `Do you have example sites, brand colours, or layout references matching "${req.evidenceQuote}"?`
          : "Do you have existing brand guidelines or visual examples you like?",
        reason: "Aligns look and feel before design and UI work begins.",
      };
    default:
      return {
        question: `Could you clarify what you expect for "${req.title}"?`,
        reason: "Resolves scope ambiguity before implementation starts.",
      };
  }
}

function normalizeQuestionSignature(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(
      /\b(what|which|who|how|could|would|you|clarify|please|the|is|are|for|will|be|to|do|does|we|your|or|and|should|have)\b/g,
      " "
    )
    .replace(/\s+/g, " ")
    .trim();
}

function effectivePriority(
  modelPriority: ClarificationPriority | undefined,
  req: Requirement
): ClarificationPriority {
  const inferred = inferQuestionPriority(req);
  if (!modelPriority) return inferred;
  // Never allow high-impact scope/timeline/acceptance/pages blockers to drop to LOW
  if (inferred === "HIGH" && modelPriority === "LOW") return "HIGH";
  return modelPriority;
}

/**
 * Produces deduplicated, client-friendly, prioritised questions strictly for
 * unresolved (unclear or missing) requirements.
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
      priority: effectivePriority(raw.priority, targetReq),
      reason:
        raw.reason.trim() || "Clarifies an unresolved project requirement.",
    });
  }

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
