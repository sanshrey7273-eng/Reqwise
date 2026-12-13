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

/**
 * Generates an actionable deliverables checklist strictly from confirmed,
 * verified, non-excluded requirements. Initial completion is always false.
 */
export function generateDeliverablesChecklist(
  originalRequest: string,
  requirements: Requirement[],
  rawDeliverables: RawModelDeliverable[] = []
): DeliverableItem[] {
  const confirmedActionable = new Map<string, Requirement>();
  for (const req of requirements) {
    if (
      req.status === "confirmed" &&
      req.verificationStatus === "verified" &&
      ACTIONABLE_CATEGORIES.has(req.category)
    ) {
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

  return items;
}
