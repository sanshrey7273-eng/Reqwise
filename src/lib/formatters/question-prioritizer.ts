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
  if (req.id.startsWith("missing-tax-handling")) {
    return {
      question:
        "Which sales tax, VAT, or GST rules should apply to customer purchases?",
      reason:
        "Configures regional checkout tax calculation accurately before launch.",
    };
  }
  if (req.id.startsWith("missing-refund-policy") || req.id.startsWith("missing-tax-refund")) {
    return {
      question:
        "What is your return, cancellation, or refund policy for customer orders?",
      reason:
        "Defines customer-facing order return windows and refund workflows.",
    };
  }
  if (req.id.startsWith("missing-booking-rules")) {
    return {
      question:
        "What available hours, slot durations, and cancellation rules should apply to bookings?",
      reason:
        "Prevents scheduling conflicts and sets clear customer reservation policies.",
    };
  }
  if (req.id.startsWith("missing-user-roles")) {
    return {
      question:
        "Which user roles and permission levels (for example, admin, staff, or customer) are required?",
      reason:
        "Defines access boundaries and dashboard workflows for each user type.",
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

function expandCompoundQuestion(
  question: string
): Array<{ question: string; priority?: ClarificationPriority }> {
  const lower = question.toLowerCase();
  const parts: Array<{ question: string; priority?: ClarificationPriority }> = [];

  const mentionsTax = /\b(tax|vat|gst)\b/.test(lower);
  const mentionsRefund = /\b(refund|returns?)\b/.test(lower);
  const mentionsAcceptance = /\b(acceptance\s+criteria|definition\s+of\s+done|approve\s+the\s+completed)\b/.test(
    lower
  );

  if ((mentionsTax && mentionsRefund) || (mentionsTax && mentionsAcceptance) || (mentionsRefund && mentionsAcceptance)) {
    if (mentionsTax) {
      parts.push({
        question: "Which sales tax rules should apply to customer purchases?",
        priority: "MEDIUM",
      });
    }
    if (mentionsRefund) {
      parts.push({
        question: "What is your return or refund policy for customer orders?",
        priority: "MEDIUM",
      });
    }
    if (mentionsAcceptance) {
      parts.push({
        question:
          "What conditions must be met before you approve the completed project?",
        priority: "HIGH",
      });
    }
    return parts;
  }

  return [{ question }];
}

function allocateUniqueQuestionId(
  preferred: string | undefined,
  usedIds: Set<string>,
  fallbackIndex: number
): string {
  const base = preferred?.trim() || `q-${fallbackIndex}`;
  let candidate = base;
  let suffix = 2;
  while (usedIds.has(candidate)) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  usedIds.add(candidate);
  return candidate;
}

/**
 * Produces deduplicated, client-friendly, prioritised questions strictly for
 * unresolved (unclear or missing) requirements. Supports multiple distinct
 * atomic questions linked to the same requirement ID when independent answers are needed.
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
  const seenSignatures = new Set<string>();
  const usedIds = new Set<string>();

  for (const raw of rawQuestions) {
    const targetReq = unresolvedById.get(raw.requirementId);
    if (!targetReq) continue;

    const cleanQuestion = raw.question.trim();
    if (!cleanQuestion) continue;

    const expanded = expandCompoundQuestion(cleanQuestion);
    for (let idx = 0; idx < expanded.length; idx += 1) {
      const piece = expanded[idx]!;
      const sig = normalizeQuestionSignature(piece.question);
      if (sig && seenSignatures.has(sig)) continue;

      if (sig) seenSignatures.add(sig);

      questions.push({
        id: allocateUniqueQuestionId(
          expanded.length === 1 && raw.id
            ? raw.id
            : `${raw.id || "q"}-${questions.length + 1}`,
          usedIds,
          questions.length + 1
        ),
        requirementId: targetReq.id,
        question: piece.question,
        priority: effectivePriority(piece.priority ?? raw.priority, targetReq),
        reason:
          raw.reason.trim() || "Clarifies an unresolved project requirement.",
      });
    }
  }

  for (const req of unresolvedById.values()) {
    // Also ensure compound missing descriptions covering tax + refund or acceptance aren't left unaddressed
    const reqText = `${req.title} ${req.description}`.toLowerCase();
    const existingForReq = questions.filter((q) => q.requirementId === req.id);
    if (existingForReq.length === 0) {
      const fallback = buildFallbackQuestion(req);
      const expandedFallback = expandCompoundQuestion(fallback.question);
      for (const piece of expandedFallback) {
        const sig = normalizeQuestionSignature(piece.question);
        if (sig && seenSignatures.has(sig)) continue;

        if (sig) seenSignatures.add(sig);

        questions.push({
          id: allocateUniqueQuestionId(undefined, usedIds, questions.length + 1),
          requirementId: req.id,
          question: piece.question,
          priority: piece.priority ?? inferQuestionPriority(req),
          reason: fallback.reason,
        });
      }
    } else if (
      /\btax\b/.test(reqText) &&
      /\brefund\b/.test(reqText) &&
      !existingForReq.some((q) => /\brefund\b/i.test(q.question))
    ) {
      const refundQ = "What is your return or refund policy for customer orders?";
      const sig = normalizeQuestionSignature(refundQ);
      if (!seenSignatures.has(sig)) {
        seenSignatures.add(sig);
        questions.push({
          id: allocateUniqueQuestionId(undefined, usedIds, questions.length + 1),
          requirementId: req.id,
          question: refundQ,
          priority: "MEDIUM",
          reason: "Covers the return/refund policy component separately from tax rules.",
        });
      }
    }
  }

  return questions.sort(
    (a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
  );
}
