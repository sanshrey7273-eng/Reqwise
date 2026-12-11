import type { ProjectBrief, Requirement, SummaryCounts } from "@/types/analysis";

const TO_BE_CONFIRMED = "To be confirmed";

function joinConfirmedDescriptions(
  reqs: Requirement[],
  categories: Requirement["category"][]
): string {
  const matched = reqs.filter(
    (r) => r.status === "confirmed" && categories.includes(r.category)
  );
  if (matched.length === 0) return TO_BE_CONFIRMED;
  return matched.map((r) => `${r.title}: ${r.description}`).join(" ");
}

function collectConfirmedLines(
  reqs: Requirement[],
  categories: Requirement["category"][]
): string[] {
  const matched = reqs.filter(
    (r) => r.status === "confirmed" && categories.includes(r.category)
  );
  if (matched.length === 0) return [TO_BE_CONFIRMED];
  return matched.map((r) =>
    r.category === "exclusions"
      ? `Excluded — ${r.title}`
      : `${r.title}: ${r.description}`
  );
}

export function computeSummaryCounts(requirements: Requirement[]): SummaryCounts {
  let confirmed = 0;
  let unclear = 0;
  let missing = 0;

  for (const req of requirements) {
    if (req.status === "confirmed") confirmed += 1;
    else if (req.status === "unclear") unclear += 1;
    else missing += 1;
  }

  return {
    confirmed,
    unclear,
    missing,
    total: requirements.length,
  };
}

export function buildVerifiedProjectSummary(
  projectTitle: string,
  requirements: Requirement[]
): string {
  const counts = computeSummaryCounts(requirements);
  const confirmedItems = requirements
    .filter((r) => r.status === "confirmed")
    .slice(0, 3)
    .map((r) => r.title);

  if (confirmedItems.length === 0) {
    return `${projectTitle}: 0 confirmed requirements verified from source text; ${counts.unclear} unclear and ${counts.missing} missing decisions require clarification.`;
  }

  return `${projectTitle}: ${counts.confirmed} confirmed (${confirmedItems.join(", ")}), ${counts.unclear} unclear, and ${counts.missing} missing decisions identified from the request.`;
}

/**
 * Generates an evidence-backed ProjectBrief strictly from validated requirements.
 * Never introduces unverified model claims; unresolved fields default to "To be confirmed".
 */
export function generateProjectBrief(
  projectTitle: string,
  requirements: Requirement[]
): ProjectBrief {
  const confirmedReqs = requirements.filter((r) => r.status === "confirmed");
  const openReqs = requirements.filter(
    (r) => r.status === "unclear" || r.status === "missing"
  );

  const projectOverview =
    confirmedReqs.length > 0
      ? `${projectTitle} — Confirmed items: ${confirmedReqs
          .map((r) => r.title)
          .join("; ")}. Unresolved decisions: ${openReqs.length}.`
      : `${projectTitle} — ${TO_BE_CONFIRMED} (${openReqs.length} unresolved items require client input).`;

  const objective = joinConfirmedDescriptions(requirements, [
    "objective",
    "project_type",
  ]);

  const confirmedScope = collectConfirmedLines(requirements, [
    "project_type",
    "scope",
    "pages",
    "objective",
  ]);

  const functionalRequirements = collectConfirmedLines(requirements, [
    "features",
  ]);

  const designRequirements = collectConfirmedLines(requirements, ["design"]);

  const constraintsAndExclusions = collectConfirmedLines(requirements, [
    "exclusions",
    "constraints",
    "budget",
  ]);

  const timeline = joinConfirmedDescriptions(requirements, ["timeline"]);
  const responsibilities = joinConfirmedDescriptions(requirements, [
    "responsibilities",
  ]);
  const contentOwnership = joinConfirmedDescriptions(requirements, [
    "content_ownership",
  ]);
  const acceptanceCriteria = joinConfirmedDescriptions(requirements, [
    "acceptance_criteria",
  ]);

  const openDecisions =
    openReqs.length > 0
      ? openReqs.map(
          (r) =>
            `[${r.status.toUpperCase()}] ${r.title}: ${r.description}`
        )
      : ["None"];

  return {
    projectOverview,
    objective,
    confirmedScope,
    functionalRequirements,
    designRequirements,
    constraintsAndExclusions,
    timeline,
    responsibilities,
    contentOwnership,
    acceptanceCriteria,
    openDecisions,
  };
}
