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

function buildDesignRequirementLines(reqs: Requirement[]): string[] {
  const lines: string[] = [];
  for (const r of reqs) {
    if (r.category !== "design") continue;
    if (r.status === "confirmed") {
      lines.push(`${r.title}: ${r.description}`);
    } else if (r.status === "unclear") {
      const pref = (r.evidenceQuote ?? r.title).trim();
      lines.push(
        `The client prefers "${pref}". Specific design references and visual guidelines are to be confirmed.`
      );
    }
  }
  return lines.length > 0 ? lines : [TO_BE_CONFIRMED];
}

function buildTimelineSummary(reqs: Requirement[]): string {
  const confirmed = reqs.filter(
    (r) => r.status === "confirmed" && r.category === "timeline"
  );
  if (confirmed.length > 0) {
    return confirmed.map((r) => `${r.title}: ${r.description}`).join(" ");
  }

  const unclear = reqs.filter(
    (r) => r.status === "unclear" && r.category === "timeline"
  );
  if (unclear.length > 0) {
    const prefs = unclear
      .map((r) => `"${(r.evidenceQuote ?? r.title).trim()}"`)
      .join(", ");
    return `The client indicated ${prefs}. The exact launch date is to be confirmed.`;
  }

  return TO_BE_CONFIRMED;
}

function buildConstraintLines(reqs: Requirement[]): string[] {
  const lines: string[] = [];
  for (const r of reqs) {
    if (
      r.category !== "exclusions" &&
      r.category !== "constraints" &&
      r.category !== "budget"
    ) {
      continue;
    }
    if (r.status === "confirmed") {
      lines.push(
        r.category === "exclusions"
          ? `Excluded — ${r.title}`
          : `${r.title}: ${r.description}`
      );
    } else if (r.status === "unclear") {
      lines.push(
        `${r.title}: ${r.description} (Exact constraint details to be confirmed.)`
      );
    }
  }
  return lines.length > 0 ? lines : [TO_BE_CONFIRMED];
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
    return `${projectTitle}: 0 confirmed requirements extracted from source text; ${counts.unclear} unclear and ${counts.missing} missing decisions require clarification.`;
  }

  return `${projectTitle}: ${counts.confirmed} confirmed (${confirmedItems.join(", ")}), ${counts.unclear} unclear, and ${counts.missing} missing decisions identified from the request.`;
}

/**
 * Generates an evidence-backed ProjectBrief strictly from validated requirements.
 * Preserves partially supplied client preferences marked "to be confirmed" and
 * defaults truly omitted fields to "To be confirmed" without inventing facts.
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

  const designRequirements = buildDesignRequirementLines(requirements);
  const constraintsAndExclusions = buildConstraintLines(requirements);
  const timeline = buildTimelineSummary(requirements);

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
