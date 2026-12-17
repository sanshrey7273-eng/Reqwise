import type { Requirement, RequirementCategory } from "@/types/analysis";
import type {
  ReadinessCategoryItem,
  ReadinessCategoryKey,
} from "@/types/readiness";
import { READINESS_POLICY } from "@/lib/readiness/readiness-rules";

interface CategoryDefinition {
  key: ReadinessCategoryKey;
  label: string;
  sourceCategories: RequirementCategory[];
}

const CATEGORY_DEFINITIONS: CategoryDefinition[] = [
  {
    key: "objective",
    label: "Objective & Project Type",
    sourceCategories: ["objective", "project_type"],
  },
  {
    key: "scope",
    label: "Scope & Exclusions",
    sourceCategories: ["scope", "exclusions"],
  },
  {
    key: "pages",
    label: "Pages & Screens",
    sourceCategories: ["pages"],
  },
  {
    key: "features",
    label: "Functional Features",
    sourceCategories: ["features"],
  },
  {
    key: "design",
    label: "Design & UX",
    sourceCategories: ["design"],
  },
  {
    key: "content_ownership",
    label: "Content & Assets",
    sourceCategories: ["content_ownership"],
  },
  {
    key: "timeline",
    label: "Timeline",
    sourceCategories: ["timeline"],
  },
  {
    key: "budget",
    label: "Budget",
    sourceCategories: ["budget"],
  },
  {
    key: "constraints",
    label: "Constraints",
    sourceCategories: ["constraints"],
  },
  {
    key: "responsibilities",
    label: "Responsibilities",
    sourceCategories: ["responsibilities"],
  },
  {
    key: "acceptance_criteria",
    label: "Acceptance Criteria",
    sourceCategories: ["acceptance_criteria"],
  },
];

function buildCategoryExplanation(counts: {
  confirmed: number;
  unclear: number;
  missing: number;
  disputed: number;
  total: number;
}): string {
  const parts: string[] = [];
  if (counts.confirmed > 0) parts.push(`${counts.confirmed} confirmed`);
  if (counts.unclear > 0) parts.push(`${counts.unclear} unclear`);
  if (counts.missing > 0) parts.push(`${counts.missing} missing`);
  if (counts.disputed > 0) parts.push(`${counts.disputed} disputed`);
  return parts.length > 0
    ? parts.join(", ")
    : "No extracted requirements in this category.";
}

export function buildCategoryBreakdown(
  requirements: Requirement[],
  disputedReqIds: Set<string>
): ReadinessCategoryItem[] {
  return CATEGORY_DEFINITIONS.map((def) => {
    const matching = requirements.filter((r) =>
      def.sourceCategories.includes(r.category)
    );

    if (matching.length === 0) {
      return {
        key: def.key,
        label: def.label,
        sourceCategories: def.sourceCategories,
        isApplicable: false,
        score: null,
        statusLabel: "Not Applicable",
        counts: {
          confirmed: 0,
          unclear: 0,
          missing: 0,
          disputed: 0,
          total: 0,
        },
        explanation: "Not referenced or required in the current requirement set.",
        primaryRequirementId: null,
      };
    }

    let confirmed = 0;
    let unclear = 0;
    let missing = 0;
    let disputed = 0;

    for (const req of matching) {
      if (disputedReqIds.has(req.id)) {
        disputed += 1;
      } else if (req.status === "confirmed") {
        confirmed += 1;
      } else if (req.status === "unclear") {
        unclear += 1;
      } else {
        missing += 1;
      }
    }

    const total = matching.length;
    const rawScore =
      ((confirmed * READINESS_POLICY.weights.confirmed +
        unclear * READINESS_POLICY.weights.unclear) /
        total) *
      100;
    const score = Math.max(0, Math.min(100, Math.round(rawScore)));

    const statusLabel: ReadinessCategoryItem["statusLabel"] =
      disputed > 0
        ? "Has Conflict"
        : score >= 85
          ? "Clear"
          : score >= 50
            ? "Needs Clarification"
            : "Missing Key Info";

    const primaryReq =
      matching.find((r) => disputedReqIds.has(r.id)) ??
      matching.find((r) => r.status === "missing") ??
      matching.find((r) => r.status === "unclear") ??
      matching[0] ??
      null;

    return {
      key: def.key,
      label: def.label,
      sourceCategories: def.sourceCategories,
      isApplicable: true,
      score,
      statusLabel,
      counts: { confirmed, unclear, missing, disputed, total },
      explanation: buildCategoryExplanation({
        confirmed,
        unclear,
        missing,
        disputed,
        total,
      }),
      primaryRequirementId: primaryReq?.id ?? null,
    };
  });
}
