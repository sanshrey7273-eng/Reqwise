import type {
  DeliverableItem,
  RawModelDeliverable,
  Requirement,
} from "@/types/analysis";
import {
  detectExplicitExclusions,
  isSubjectExcluded,
} from "@/lib/verification/ambiguity-detector";

const ACTIONABLE_CATEGORIES = new Set<Requirement["category"]>([
  "project_type",
  "scope",
  "pages",
  "features",
  "design",
  "objective",
  "constraints",
]);

function normalizeTitleKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isVerifiedActionableRequirement(req: Requirement): boolean {
  if (req.status !== "confirmed") return false;
  if (!ACTIONABLE_CATEGORIES.has(req.category)) return false;
  if (req.verificationStatus === "verified") return true;
  // Approved client clarifications, human conflict resolutions, and manual confirmations
  // do not carry original-message offsets and must remain eligible for deliverables.
  return (
    req.provenanceType === "clarification_answer" ||
    req.provenanceType === "human_edit"
  );
}

function isAccessibilityOrUsabilityDeliverable(text: string): boolean {
  return /\b(?:accessible|accessibility|keyboard|two\s+clicks?|user[\s-]?friendly|usability|intuitive|wcag|responsive\s+navigation|screen\s+reader)\b/i.test(
    text
  );
}

function isPureVisualDesignDeliverable(
  title: string,
  req: Requirement | undefined
): boolean {
  if (isAccessibilityOrUsabilityDeliverable(`${title} ${req?.title ?? ""} ${req?.description ?? ""}`)) {
    return false;
  }
  const combined = `${title} ${req?.title ?? ""}`.toLowerCase();
  const matchesVisualTerms =
    /\b(?:visual|design\s+system|corporate\s+(?:professional\s+)?(?:layout|appearance)|professional\s+appearance|modern|clean|minimalist|sleek|colou?r|palette|typography|aesthetic|look\s+and\s+feel|branding)\b/i.test(
      combined
    );
  return matchesVisualTerms && (!req || req.category === "design");
}

/**
 * Consolidates overlapping visual styling deliverables into one coherent design-system
 * deliverable while preserving distinct usability/accessibility deliverables and
 * ensuring functional capabilities (like enquiry forms) are never buried inside container scopes.
 */
export function normalizeAndConsolidateDeliverables<
  T extends {
    id: string;
    requirementId: string;
    title: string;
    isCompleted: boolean;
    source?: "ai" | "manual";
    isEdited?: boolean;
  },
>(
  items: T[],
  requirements: Requirement[]
): T[] {
  const reqById = new Map(requirements.map((r) => [r.id, r]));
  const result: T[] = [];
  const seenNormalized = new Set<string>();
  let visualDesignIndex: number | null = null;
  let visualDesignCount = 0;

  for (const item of items) {
    const cleanTitle = item.title.trim();
    if (!cleanTitle) continue;
    const linkedReq = reqById.get(item.requirementId);

    const isEditableManual = item.source === "manual" || Boolean(item.isEdited);
    if (!isEditableManual && isPureVisualDesignDeliverable(cleanTitle, linkedReq)) {
      visualDesignCount += 1;
      if (visualDesignIndex === null) {
        visualDesignIndex = result.length;
        result.push(item);
      } else if (visualDesignCount >= 2) {
        const existing = result[visualDesignIndex]!;
        if (!/typography|whitespace|corporate/i.test(existing.title)) {
          result[visualDesignIndex] = {
            ...existing,
            title: cleanTitle.length > existing.title.length ? cleanTitle : existing.title,
          };
        } else if (cleanTitle.length > existing.title.length && /design\s+system|corporate/i.test(cleanTitle)) {
          result[visualDesignIndex] = { ...existing, title: cleanTitle };
        }
        if (item.isCompleted && !existing.isCompleted) {
          result[visualDesignIndex] = { ...result[visualDesignIndex]!, isCompleted: true };
        }
      }
      continue;
    }

    const key = normalizeTitleKey(cleanTitle);
    if (!key || seenNormalized.has(key)) continue;
    seenNormalized.add(key);
    result.push(item);
  }

  return result;
}

/**
 * Generates an actionable deliverables checklist strictly from confirmed,
 * verified or human/clarification-approved, non-excluded requirements. Initial completion is always false.
 */
export function generateDeliverablesChecklist(
  originalRequest: string,
  requirements: Requirement[],
  rawDeliverables: RawModelDeliverable[] = []
): DeliverableItem[] {
  const confirmedActionable = new Map<string, Requirement>();
  for (const req of requirements) {
    if (isVerifiedActionableRequirement(req)) {
      confirmedActionable.set(req.id, req);
    }
  }

  const exclusions = detectExplicitExclusions(originalRequest);
  const items: DeliverableItem[] = [];
  const seenTitles = new Set<string>();
  const coveredRequirementIds = new Set<string>();

  // 1. Accept model-proposed deliverables only if tied to a verified confirmed requirement and not excluded.
  for (const raw of rawDeliverables) {
    const parentReq = confirmedActionable.get(raw.requirementId);
    if (!parentReq) continue;

    const cleanTitle = raw.title.trim();
    if (!cleanTitle) continue;
    if (isSubjectExcluded(cleanTitle, exclusions)) continue;

    const key = normalizeTitleKey(cleanTitle);
    if (seenTitles.has(key)) continue;
    seenTitles.add(key);
    coveredRequirementIds.add(parentReq.id);

    items.push({
      id: raw.id || `deliv-${items.length + 1}`,
      requirementId: parentReq.id,
      title: cleanTitle,
      isCompleted: false,
    });
  }

  // 2. Ensure every verified confirmed actionable requirement is represented consistently.
  // Project-level objective/project_type containers do not force a duplicate task if concrete child
  // features/pages already cover the build and no model deliverable targeted them, whereas if no
  // child feature/page deliverables exist, the project_type/objective still receives a task.
  const hasConcreteChildDeliverables = Array.from(confirmedActionable.values()).some(
    (r) =>
      r.category === "features" ||
      r.category === "pages" ||
      r.category === "scope"
  );

  for (const req of confirmedActionable.values()) {
    if (coveredRequirementIds.has(req.id)) continue;

    if (
      (req.category === "project_type" || req.category === "objective") &&
      hasConcreteChildDeliverables
    ) {
      continue;
    }

    const title =
      req.category === "constraints"
        ? `Meet constraint: ${req.title.trim()}`
        : req.title.trim();
    if (isSubjectExcluded(title, exclusions)) continue;

    const key = normalizeTitleKey(title);
    if (seenTitles.has(key)) continue;
    seenTitles.add(key);

    items.push({
      id: `deliv-${items.length + 1}`,
      requirementId: req.id,
      title,
      isCompleted: false,
    });
  }

  return normalizeAndConsolidateDeliverables(items, requirements);
}
