import {
  buildCurrentProjectOverview,
  sanitizeInternalExtractionArtifacts,
} from "@/lib/workspace/project-state-reconciler";
import type { ProjectBrief, Requirement, SummaryCounts } from "@/types/analysis";

const TO_BE_CONFIRMED = "To be confirmed";

function isTautologicalLine(title: string, desc: string): boolean {
  const norm = (s: string) =>
    s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  const t = norm(title);
  const d = norm(desc);
  return !d || d === t || d === `a ${t}` || d === `an ${t}`;
}

function joinConfirmedDescriptions(
  reqs: Requirement[],
  categories: Requirement["category"][]
): string {
  const matched = reqs.filter(
    (r) => r.status === "confirmed" && categories.includes(r.category)
  );
  if (matched.length === 0) return TO_BE_CONFIRMED;
  return matched
    .map((r) => {
      const cleanDesc = sanitizeInternalExtractionArtifacts(r.description);
      const cleanTitle = sanitizeInternalExtractionArtifacts(r.title);
      return isTautologicalLine(cleanTitle, cleanDesc)
        ? cleanTitle
        : `${cleanTitle}: ${cleanDesc}`;
    })
    .join(" ");
}

function collectConfirmedLines(
  reqs: Requirement[],
  categories: Requirement["category"][]
): string[] {
  const matched = reqs.filter(
    (r) => r.status === "confirmed" && categories.includes(r.category)
  );
  if (matched.length === 0) return [TO_BE_CONFIRMED];
  return matched.map((r) => {
    const cleanTitle = sanitizeInternalExtractionArtifacts(r.title);
    const cleanDesc = sanitizeInternalExtractionArtifacts(r.description);
    if (r.category === "exclusions") {
      return /^exclud/i.test(cleanTitle) ? cleanTitle : `Excluded — ${cleanTitle}`;
    }
    return isTautologicalLine(cleanTitle, cleanDesc)
      ? cleanTitle
      : `${cleanTitle}: ${cleanDesc}`;
  });
}

function isUsabilityFocusedText(text: string): boolean {
  return (
    /\b(?:user[\s-]?friendly|usability|intuitive|accessible|accessibility|navigation|two\s+clicks?|keyboard)\b/i.test(
      text
    ) &&
    !/\b(?:modern|clean|professional|minimalist|colour|color|font|typography|layout|whitespace|palette|branding|imagery)\b/i.test(
      text
    )
  );
}

function buildDesignRequirementLines(reqs: Requirement[]): string[] {
  const lines: string[] = [];
  const seen = new Set<string>();
  const pushUnique = (line: string) => {
    const norm = line
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!norm || seen.has(norm)) return;
    seen.add(norm);
    lines.push(line);
  };

  for (const r of reqs) {
    if (r.category !== "design") continue;
    if (r.status === "confirmed") {
      const cleanTitle = sanitizeInternalExtractionArtifacts(r.title);
      const cleanDesc = sanitizeInternalExtractionArtifacts(r.description);
      pushUnique(
        isTautologicalLine(cleanTitle, cleanDesc)
          ? cleanTitle
          : `${cleanTitle}: ${cleanDesc}`
      );
    } else if (r.status === "unclear") {
      const pref = (r.evidenceQuote ?? r.title).trim();
      const combined = `${r.title} ${r.description} ${r.evidenceQuote ?? ""}`;
      if (isUsabilityFocusedText(combined)) {
        pushUnique(
          `The client prefers "${pref}". Concrete navigation flows, responsiveness, and accessibility expectations are to be confirmed.`
        );
      } else {
        pushUnique(
          `The client prefers "${pref}". Specific design references and visual guidelines are to be confirmed.`
        );
      }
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
      const cleanedTitle = r.title
        .trim()
        .replace(/^exclud(?:ed\s*[—:-]\s*|e\s+)/i, "");
      const formattedExclusionTitle = cleanedTitle
        ? cleanedTitle.charAt(0).toUpperCase() + cleanedTitle.slice(1)
        : r.title;
      lines.push(
        r.category === "exclusions"
          ? `Excluded — ${formattedExclusionTitle}`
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
  void confirmedReqs;

  const projectOverview = buildCurrentProjectOverview({
    projectTitle,
    requirements,
  });

  const objective = joinConfirmedDescriptions(requirements, ["objective"]);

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
