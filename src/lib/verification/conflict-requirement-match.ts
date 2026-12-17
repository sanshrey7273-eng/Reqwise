import type { Requirement } from "@/types/analysis";
import type { ContradictionCategory, ContradictionSubtype, WorkspaceContradictionItem } from "@/types/contradiction";

export interface ConflictMatchContext {
  category: ContradictionCategory;
  subtype: ContradictionSubtype;
  title: string;
  affectedSourceRequirementId?: string | null;
  affectedRequirementId?: string | null;
  evidenceQuotes?: string[];
  evidenceRelevantReqIds?: Array<string | null | undefined>;
}

const ALLOWED_CATEGORIES_BY_SUBTYPE: Record<
  ContradictionSubtype,
  Set<Requirement["category"]>
> = {
  deadline: new Set(["timeline"]),
  budget: new Set(["budget", "constraints"]),
  ownership: new Set(["content_ownership", "responsibilities"]),
  design: new Set(["design"]),
  technical_constraint: new Set(["constraints", "scope"]),
  platform: new Set(["constraints", "scope", "project_type"]),
  numerical_constraint: new Set(["pages", "scope", "constraints", "budget"]),
  feature: new Set(["features", "exclusions", "scope"]),
  inclusion_exclusion: new Set(["features", "exclusions", "scope", "budget"]),
  other: new Set(["scope", "features", "constraints", "budget"]),
};

const FEATURE_TOPIC_MATCHERS: Array<{
  conflictRegex: RegExp;
  reqRegex: RegExp;
}> = [
  {
    conflictRegex: /\b(?:login|sign[\s-]?in|customer\s+account|user\s+account|accounts?|authentication)\b/i,
    reqRegex: /\b(?:login|sign[\s-]?in|customer\s+account|user\s+account|accounts?|authentication)\b/i,
  },
  {
    conflictRegex: /\b(?:payment|stripe|paypal|razorpay|checkout|billing|self[\s-]?pay|card\s+collection|consultation\s+fee)\b/i,
    reqRegex: /\b(?:payment|stripe|paypal|razorpay|checkout|billing|self[\s-]?pay|card\s+collection|consultation\s+fee|budget)\b/i,
  },
  {
    conflictRegex: /\b(?:budget|cost|price|pricing|fee)\b/i,
    reqRegex: /\b(?:budget|cost|price|pricing|fee|billing)\b/i,
  },
  {
    conflictRegex: /\b(?:blog|articles?|news\s+feed)\b/i,
    reqRegex: /\b(?:blog|articles?|news\s+feed)\b/i,
  },
  {
    conflictRegex: /\b(?:shopping\s+cart|cart)\b/i,
    reqRegex: /\b(?:shopping\s+cart|cart)\b/i,
  },
  {
    conflictRegex: /\b(?:search|filter)\b/i,
    reqRegex: /\b(?:search|filter)\b/i,
  },
  {
    conflictRegex: /\b(?:reviews?|ratings?)\b/i,
    reqRegex: /\b(?:reviews?|ratings?)\b/i,
  },
  {
    conflictRegex: /\b(?:admin\s+panel|admin\s+dashboard|cms)\b/i,
    reqRegex: /\b(?:admin\s+panel|admin\s+dashboard|cms)\b/i,
  },
];

/**
 * Determines whether a workspace requirement belongs to the same semantic domain/topic
 * as a conflict so unrelated items (such as pages, enquiry forms, or acceptance criteria)
 * are never falsely marked disputed or overwritten during conflict resolution.
 */
export function isRequirementCompatibleWithConflict(
  req: Pick<Requirement, "id" | "category" | "title" | "description">,
  conflict: ConflictMatchContext | WorkspaceContradictionItem
): boolean {
  const subtype = conflict.subtype;
  const allowed = ALLOWED_CATEGORIES_BY_SUBTYPE[subtype];
  if (allowed && !allowed.has(req.category)) {
    return false;
  }

  const reqText = `${req.title} ${req.description}`.toLowerCase();
  const quotes =
    "evidence" in conflict
      ? conflict.evidence.map((e) => e.evidenceQuote)
      : (conflict.evidenceQuotes ?? []);
  const conflictText = `${conflict.title} ${quotes.join(" ")}`.toLowerCase();

  if (subtype === "numerical_constraint") {
    if (/\bpages?\b/i.test(conflictText)) {
      return (
        req.category === "pages" ||
        /\b(?:pages?|case\s+studies|our\s+team|home|services|about|contact)\b/i.test(
          reqText
        )
      );
    }
    if (/\bscreens?\b/i.test(conflictText)) {
      return req.category === "pages" || /\bscreens?\b/i.test(reqText);
    }
  }

  if (subtype === "feature" || subtype === "inclusion_exclusion") {
    const titleMatchers = FEATURE_TOPIC_MATCHERS.filter((m) =>
      m.conflictRegex.test(conflict.title)
    );
    const activeMatchers =
      titleMatchers.length > 0
        ? titleMatchers
        : FEATURE_TOPIC_MATCHERS.filter((m) => m.conflictRegex.test(conflictText));
    if (activeMatchers.length > 0) {
      return activeMatchers.some((m) => m.reqRegex.test(reqText));
    }
  }

  return true;
}

/**
 * Safely collects requirement IDs genuinely disputed by open conflicts, ignoring
 * corrupted cross-topic evidence bindings (such as login/payment conflicts bound to
 * unrelated page scope, enquiry forms, or acceptance criteria from shared answers)
 * while preserving explicit domain-valid and direct single-target references.
 */
export function collectSafeDisputedRequirementIds(
  requirements: Requirement[],
  contradictions: WorkspaceContradictionItem[]
): Set<string> {
  const reqMap = new Map(requirements.map((r) => [r.id, r]));
  const disputed = new Set<string>();

  for (const conflict of contradictions) {
    if (conflict.resolutionStatus !== "open") continue;

    const primaryIds = new Set<string>();
    if (conflict.affectedSourceRequirementId) {
      primaryIds.add(conflict.affectedSourceRequirementId);
    }
    if (conflict.affectedRequirementId) {
      primaryIds.add(conflict.affectedRequirementId);
    }

    const conflictText = `${conflict.title} ${(conflict.evidence ?? [])
      .map((e) => e.evidenceQuote)
      .join(" ")}`.toLowerCase();
    const isSpecificIsolatedConflict =
      /\b(?:login|sign[\s-]?in|customer\s+account|user\s+account|authentication|payment|stripe|paypal|razorpay|checkout|pages?)\b/i.test(
        conflictText
      );

    for (const cid of primaryIds) {
      const req = reqMap.get(cid);
      if (!req) continue;
      const compatible = isRequirementCompatibleWithConflict(req, conflict);
      if (compatible) {
        disputed.add(cid);
        continue;
      }
      // Reject corrupted clarification-answer / protected-category bindings when a specific isolated
      // conflict (login / payment / page count) points at an unrelated item like pages, enquiry form,
      // or acceptance criteria.
      const isProtectedCrossTopicMismatch =
        isSpecificIsolatedConflict &&
        (req.provenanceType === "clarification_answer" ||
          req.id.startsWith("clar-") ||
          req.category === "pages" ||
          req.category === "acceptance_criteria" ||
          /\benquiry\s+form\b|\bcontact\s+form\b/i.test(`${req.title} ${req.description}`));

      if (!isProtectedCrossTopicMismatch) {
        disputed.add(cid);
      }
    }

    for (const ev of conflict.evidence ?? []) {
      const evIds = [ev.relevantSourceRequirementId, ev.relevantRequirementId];
      for (const eid of evIds) {
        if (!eid) continue;
        const req = reqMap.get(eid);
        if (req && isRequirementCompatibleWithConflict(req, conflict)) {
          disputed.add(eid);
        }
      }
    }
  }

  return disputed;
}
