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

  // 2. Ensure verified confirmed features/pages/project_type items without a deliverable get one.
  for (const req of confirmedActionable.values()) {
    if (coveredRequirementIds.has(req.id)) continue;
    if (
      req.category !== "features" &&
      req.category !== "pages" &&
      req.category !== "project_type"
    ) {
      continue;
    }

    const title = req.title.trim();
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
