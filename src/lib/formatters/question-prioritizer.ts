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
  "project_type",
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

function isEcommerceContext(reqs: Requirement[]): boolean {
  return reqs.some((r) =>
    /\b(storefront|online store|shop|catalog(ue)?|cart|checkout|stripe|razorpay|sku|merch|e[\s-]?commerce|roastery)\b/i.test(
      `${r.title} ${r.description} ${r.evidenceQuote ?? ""}`
    )
  );
}

function isUsabilityFocusedRequirement(req: Pick<Requirement, "title" | "description" | "evidenceQuote">): boolean {
  const combined = `${req.title} ${req.description} ${req.evidenceQuote ?? ""}`;
  return (
    /\b(?:usability|user[-\s]?friendly|easy\s+to\s+use|intuitive|navigation|friction|clicks?|onboarding|accessible|accessibility|keyboard)\b/i.test(
      combined
    ) &&
    !/\b(?:modern|clean|professional|minimalist|sleek|colour|color|font|typography|palette|branding|imagery)\b/i.test(
      combined
    )
  );
}

function isVisualDesignAestheticReq(req: Requirement): boolean {
  return req.category === "design" && !isUsabilityFocusedRequirement(req);
}

export function buildFallbackQuestion(
  req: Requirement,
  allReqs: Requirement[] = []
): {
  question: string;
  reason: string;
} {
  if (isUsabilityFocusedRequirement(req)) {
    return {
      question:
        "What specific user experience outcomes or navigation goals matter most (for example, mobile responsiveness, accessibility standards, or maximum steps to reach key actions)?",
      reason:
        "Turns subjective usability goals into testable navigation, responsiveness, and accessibility criteria.",
    };
  }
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

  if (req.id.startsWith("missing-objective")) {
    return {
      question:
        "What is the primary business goal of this project (for example, generating qualified enquiries or presenting services)?",
      reason:
        "Clarifies the core business outcome so layout, messaging, and calls to action align.",
    };
  }
  switch (req.category) {
    case "objective":
      return {
        question:
          "What is the main business goal or measurable outcome you want this project to achieve?",
        reason: "Aligns deliverables and design priorities around concrete business goals.",
      };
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
        question: isEcommerceContext(allReqs)
          ? "Who will provide the written copy, photos, product details, and branding assets?"
          : "Who will provide the written copy, logo, brand assets, and imagery?",
        reason: isEcommerceContext(allReqs)
          ? "Prevents launch delays waiting on text, photography, or product data."
          : "Prevents launch delays waiting on copy, branding, and photography.",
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
    case "budget":
      return {
        question:
          "What target budget range or commercial tier should guide scope and third-party tool choices?",
        reason:
          "Aligns feature architecture and integrations with available budget.",
      };
    case "features":
      return {
        question: req.evidenceQuote
          ? `How should "${req.evidenceQuote}" work in practice (key user actions, rules, or edge cases)?`
          : `What core functionality and expected behavior should "${req.title}" support?`,
        reason: "Clarifies functional behavior before engineering implementation.",
      };
    case "scope":
    case "project_type":
      return {
        question: req.evidenceQuote
          ? `What exact deliverables or capabilities should be included under "${req.evidenceQuote}" for the initial release?`
          : `What is included in scope — and explicitly out of scope — for "${req.title}" in the initial launch?`,
        reason: "Prevents scope creep and aligns initial release boundaries.",
      };
    case "constraints": {
      const combined = `${req.title} ${req.description} ${req.evidenceQuote ?? ""}`;
      if (
        /\b(usability|user[-\s]?friendly|easy\s+to\s+use|intuitive|navigation|friction|clicks?|onboarding)\b/i.test(
          combined
        )
      ) {
        return {
          question:
            "What specific user experience outcomes or navigation goals matter most (for example, mobile responsiveness, accessibility standards, or maximum steps to reach key actions)?",
          reason:
            "Turns subjective usability goals into testable UX and navigation criteria.",
        };
      }
      if (
        /\b(fast|speed|performance|load\s*time|latency|core\s+web\s+vitals)\b/i.test(
          combined
        )
      ) {
        return {
          question:
            "What target page-load speed, Lighthouse benchmark, or performance threshold should the build meet?",
          reason:
            "Establishes measurable performance targets before architecture and optimization.",
        };
      }
      if (
        /\b(security|privacy|gdpr|hipaa|compliance|encryption|audit|access\s+control)\b/i.test(
          combined
        )
      ) {
        return {
          question:
            "Which security, privacy, or compliance requirements (for example, encryption, access controls, or regional regulations) must be enforced?",
          reason:
            "Defines non-negotiable security and compliance safeguards upfront.",
        };
      }
      return {
        question: req.evidenceQuote
          ? `What measurable requirement or technical boundary should satisfy "${req.evidenceQuote}"?`
          : `What concrete technical, browser, or operational constraints should apply to ${req.title.toLowerCase()}?`,
        reason:
          "Converts broad constraints into verifiable technical specifications.",
      };
    }
    default:
      return {
        question: req.evidenceQuote
          ? `Could you confirm the exact scope or boundary intended by "${req.evidenceQuote}"?`
          : `What specific outcome or boundary should apply to ${req.title.toLowerCase()}?`,
        reason: "Resolves scope ambiguity cleanly before implementation starts.",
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
  // Never allow high-impact readiness blockers (critical categories) to drop below HIGH
  if (inferred === "HIGH") return "HIGH";
  if (inferred === "MEDIUM" && modelPriority === "LOW") return "MEDIUM";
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
  let visualDesignQuestionIdx: number | null = null;
  const visualQualifiersSeen: string[] = [];

  const recordVisualQualifier = (req: Requirement) => {
    const q = (req.evidenceQuote ?? req.title ?? "").trim().replace(/^["']|["']$/g, "");
    if (q && !visualQualifiersSeen.some((v) => v.toLowerCase() === q.toLowerCase())) {
      visualQualifiersSeen.push(q);
    }
  };

  for (const raw of rawQuestions) {
    const targetReq = unresolvedById.get(raw.requirementId);
    if (!targetReq) continue;

    let cleanQuestion = raw.question.trim();
    if (!cleanQuestion) continue;

    // Never ask a usability requirement for brand colours or visual references
    if (
      isUsabilityFocusedRequirement(targetReq) &&
      /\b(?:brand\s+colou?rs?|example\s+sites?|visual\s+(?:references|style|guidelines?)|layout\s+references)\b/i.test(
        cleanQuestion
      )
    ) {
      cleanQuestion = buildFallbackQuestion(targetReq, requirements).question;
    }

    // Consolidate overlapping subjective visual design reference questions into one clear question
    if (
      isVisualDesignAestheticReq(targetReq) &&
      /\b(?:example\s+sites?|brand\s+colou?rs?|layout\s+references?|visual\s+(?:style|references?|guidelines?|direction)|design\s+(?:style|references?|preferences?)|look\s+and\s+feel)\b/i.test(
        cleanQuestion
      )
    ) {
      recordVisualQualifier(targetReq);
      if (visualDesignQuestionIdx !== null) {
        const existing = questions[visualDesignQuestionIdx]!;
        if (visualQualifiersSeen.length > 1) {
          existing.question =
            `What visual style, brand colours, typography, or example websites reflect the "${visualQualifiersSeen.slice(0, 3).join(" / ")}" look you want?`;
        }
        continue;
      }
    }

    const expanded = expandCompoundQuestion(cleanQuestion);
    for (let idx = 0; idx < expanded.length; idx += 1) {
      const piece = expanded[idx]!;
      const sig = normalizeQuestionSignature(piece.question);
      if (sig && seenSignatures.has(sig)) continue;

      if (sig) seenSignatures.add(sig);

      const newIdx = questions.length;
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
          isUsabilityFocusedRequirement(targetReq)
            ? buildFallbackQuestion(targetReq, requirements).reason
            : raw.reason.trim() || "Clarifies an unresolved project requirement.",
      });
      if (
        isVisualDesignAestheticReq(targetReq) &&
        visualDesignQuestionIdx === null &&
        /\b(?:example\s+sites?|brand\s+colou?rs?|layout\s+references?|visual\s+(?:style|references?|guidelines?|direction)|design\s+(?:style|references?|preferences?)|look\s+and\s+feel)\b/i.test(
          piece.question
        )
      ) {
        visualDesignQuestionIdx = newIdx;
        recordVisualQualifier(targetReq);
      }
    }
  }

  for (const req of unresolvedById.values()) {
    // Also ensure compound missing descriptions covering tax + refund or acceptance aren't left unaddressed
    const reqText = `${req.title} ${req.description}`.toLowerCase();
    const existingForReq = questions.filter((q) => q.requirementId === req.id);
    if (existingForReq.length === 0) {
      if (isVisualDesignAestheticReq(req) && visualDesignQuestionIdx !== null) {
        recordVisualQualifier(req);
        const existing = questions[visualDesignQuestionIdx]!;
        if (visualQualifiersSeen.length > 1) {
          existing.question =
            `What visual style, brand colours, typography, or example websites reflect the "${visualQualifiersSeen.slice(0, 3).join(" / ")}" look you want?`;
        }
        continue;
      }

      const fallback = buildFallbackQuestion(req, requirements);
      const expandedFallback = expandCompoundQuestion(fallback.question);
      for (const piece of expandedFallback) {
        const sig = normalizeQuestionSignature(piece.question);
        if (sig && seenSignatures.has(sig)) continue;

        if (sig) seenSignatures.add(sig);

        const newIdx = questions.length;
        questions.push({
          id: allocateUniqueQuestionId(undefined, usedIds, questions.length + 1),
          requirementId: req.id,
          question: piece.question,
          priority: piece.priority ?? inferQuestionPriority(req),
          reason: fallback.reason,
        });
        if (isVisualDesignAestheticReq(req) && visualDesignQuestionIdx === null) {
          visualDesignQuestionIdx = newIdx;
          recordVisualQualifier(req);
        }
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
