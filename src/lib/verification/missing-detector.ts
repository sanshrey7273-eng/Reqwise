import type { ProjectTypeContext, Requirement } from "@/types/analysis";

interface MissingRule {
  idSuffix: string;
  category: Requirement["category"];
  title: string;
  description: string;
  explanation: string;
  appliesTo: (ctx: ProjectTypeContext, reqs: Requirement[]) => boolean;
  isCoveredBy: (reqs: Requirement[]) => boolean;
}

function hasAnyCategory(
  reqs: Requirement[],
  categories: Requirement["category"][]
): boolean {
  return reqs.some((r) => categories.includes(r.category));
}

function hasTopicMatch(reqs: Requirement[], pattern: RegExp): boolean {
  return reqs.some(
    (r) => pattern.test(r.title) || pattern.test(r.description)
  );
}

const MISSING_RULES: MissingRule[] = [
  {
    idSuffix: "missing-pages",
    category: "pages",
    title: "Required pages or screens",
    description:
      "The exact list of pages, views, or screens to build is not stated in the request.",
    explanation:
      "Missing project decision: no page or screen list was provided in the original request.",
    appliesTo: (ctx) =>
      ctx === "website" ||
      ctx === "web_app" ||
      ctx === "ecommerce" ||
      ctx === "portfolio" ||
      ctx === "mobile_app",
    isCoveredBy: (reqs) =>
      hasAnyCategory(reqs, ["pages"]) ||
      hasTopicMatch(reqs, /\b(pages?|screens?|views?|routes?)\b/i),
  },
  {
    idSuffix: "missing-timeline",
    category: "timeline",
    title: "Exact delivery deadline",
    description:
      "No target launch date, milestone schedule, or concrete timeframe was provided.",
    explanation:
      "Missing project decision: neither a concrete deadline nor a timeline qualifier was mentioned.",
    appliesTo: () => true,
    // Crucial: if an unclear timeline (like "ASAP" or "quickly") already exists, do NOT emit a duplicate missing deadline.
    isCoveredBy: (reqs) =>
      hasAnyCategory(reqs, ["timeline"]) ||
      hasTopicMatch(
        reqs,
        /\b(deadline|timeline|launch\s+date|schedule|delivery\s+date|timeframe|asap|quickly)\b/i
      ),
  },
  {
    idSuffix: "missing-content-ownership",
    category: "content_ownership",
    title: "Content and asset ownership",
    description:
      "The request does not state who will provide copy, images, product data, or branding assets.",
    explanation:
      "Missing project decision: content and media ownership was omitted from the request.",
    appliesTo: (ctx) => ctx !== "api_backend",
    isCoveredBy: (reqs) =>
      hasAnyCategory(reqs, ["content_ownership"]) ||
      hasTopicMatch(
        reqs,
        /\b(content|copy|images?|photos?|branding|assets?|logo|catalog(ue)?\s+data)\b/i
      ),
  },
  {
    idSuffix: "missing-responsibilities",
    category: "responsibilities",
    title: "Delivery and hosting responsibilities",
    description:
      "Responsibilities for domain, hosting/deployment, testing, and post-launch maintenance are unspecified.",
    explanation:
      "Missing project decision: team and client responsibilities were not defined.",
    appliesTo: () => true,
    isCoveredBy: (reqs) =>
      hasAnyCategory(reqs, ["responsibilities"]) ||
      hasTopicMatch(
        reqs,
        /\b(responsibilit|hosting|deploy|maintenance|ownership|client\s+provides)\b/i
      ),
  },
  {
    idSuffix: "missing-acceptance",
    category: "acceptance_criteria",
    title: "Acceptance criteria / definition of done",
    description:
      "No measurable criteria or sign-off conditions are specified to define project completion.",
    explanation:
      "Missing project decision: acceptance criteria and sign-off expectations are absent.",
    appliesTo: () => true,
    isCoveredBy: (reqs) =>
      hasAnyCategory(reqs, ["acceptance_criteria"]) ||
      hasTopicMatch(
        reqs,
        /\b(acceptance|definition\s+of\s+done|sign[\s-]?off|qa\s+criteria)\b/i
      ),
  },
];

/**
 * Ensures relevant context-aware missing decisions are surfaced without duplicating
 * existing confirmed, unclear (e.g., ASAP deadline), or missing requirements.
 */
export function detectMissingDecisions(
  projectTypeContext: ProjectTypeContext,
  existingRequirements: Requirement[]
): Requirement[] {
  const additions: Requirement[] = [];
  const usedIds = new Set(existingRequirements.map((r) => r.id));

  for (const rule of MISSING_RULES) {
    const combined = [...existingRequirements, ...additions];
    if (!rule.appliesTo(projectTypeContext, combined)) continue;
    if (rule.isCoveredBy(combined)) continue;

    let id = rule.idSuffix;
    let counter = 2;
    while (usedIds.has(id)) {
      id = `${rule.idSuffix}-${counter}`;
      counter += 1;
    }
    usedIds.add(id);

    additions.push({
      id,
      category: rule.category,
      title: rule.title,
      description: rule.description,
      status: "missing",
      evidenceQuote: null,
      evidenceStart: null,
      evidenceEnd: null,
      verificationStatus: "not_applicable",
      explanation: rule.explanation,
    });
  }

  return additions;
}
