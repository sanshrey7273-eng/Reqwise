import type { RequirementCategory } from "@/types/analysis";

export interface VagueTermRule {
  term: string;
  pattern: RegExp;
  category: RequirementCategory;
  reason: string;
}

export const VAGUE_TERM_RULES: VagueTermRule[] = [
  {
    term: "modern",
    pattern: /\bmodern\b/i,
    category: "design",
    reason:
      '"Modern" is subjective and needs specific visual references, layout style, or brand direction.',
  },
  {
    term: "simple",
    pattern: /\bsimple\b/i,
    category: "scope",
    reason:
      '"Simple" does not define exact page counts, workflows, or feature limits.',
  },
  {
    term: "professional",
    pattern: /\bprofessional\b/i,
    category: "design",
    reason:
      '"Professional" is subjective and requires concrete visual or content standards.',
  },
  {
    term: "clean",
    pattern: /\bclean\b/i,
    category: "design",
    reason:
      '"Clean" does not specify concrete UI layout, typography, or component density.',
  },
  {
    term: "user-friendly",
    pattern: /\buser[\s-]?friendly\b/i,
    category: "constraints",
    reason:
      '"User-friendly" refers to usability, navigation clarity, and accessibility expectations rather than visual styling alone, and lacks testable acceptance criteria.',
  },
  {
    term: "fast",
    pattern: /\bfast\b/i,
    category: "timeline",
    reason:
      '"Fast" is ambiguous (can refer to delivery speed or runtime performance targets).',
  },
  {
    term: "quickly",
    pattern: /\bquickly\b/i,
    category: "timeline",
    reason:
      '"Quickly" does not specify a target launch date or delivery duration.',
  },
  {
    term: "ASAP",
    pattern: /\basap\b/i,
    category: "timeline",
    reason: '"ASAP" does not provide a concrete deadline or milestone date.',
  },
  {
    term: "soon",
    pattern: /\bsoon\b/i,
    category: "timeline",
    reason: '"Soon" does not specify an actual target delivery date.',
  },
  {
    term: "scalable",
    pattern: /\bscalable\b/i,
    category: "constraints",
    reason:
      '"Scalable" lacks concrete traffic, concurrency, or growth metrics.',
  },
  {
    term: "secure",
    pattern: /\bsecure\b/i,
    category: "constraints",
    reason:
      '"Secure" does not specify required authentication, compliance, or security controls.',
  },
  {
    term: "sleek",
    pattern: /\bsleek\b/i,
    category: "design",
    reason: '"Sleek" is a subjective design preference without concrete specs.',
  },
  {
    term: "nice",
    pattern: /\bnice\b/i,
    category: "design",
    reason: '"Nice" is subjective and requires concrete visual expectations.',
  },
  {
    term: "relative timeline",
    pattern:
      /\b(?:next\s+(?:week|month|quarter|year|spring|summer|fall|autumn|winter)|this\s+(?:week|month|quarter)|(?:in\s+(?:a\s+few|several|\d+\s+to\s+\d+)\s+(?:days|weeks|months))|end\s+of\s+(?:the\s+|this\s+|next\s+)?(?:week|month|quarter|year))\b/i,
    category: "timeline",
    reason:
      "Relative timeframes describe expected timing without a specific calendar launch date or milestone.",
  },
];

export interface VagueMatch {
  term: string;
  matchedText: string;
  category: RequirementCategory;
  reason: string;
}

/**
 * Context-aware vague qualifier check.
 * Avoids falsely flagging concrete measurable statements (e.g., "fast within 300ms" or "by 15 May").
 */
export function detectVagueQualifiers(
  text: string,
  requirementCategory?: RequirementCategory
): VagueMatch[] {
  const matches: VagueMatch[] = [];
  const hasConcreteDeadline =
    /\b(\d{1,2}\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|20\d{2}-\d{2}-\d{2}|\d+\s+(day|days|week|weeks|month|months))\b/i.test(
      text
    );
  const hasConcretePerfMetric =
    /\b\d+\s*(ms|seconds?|sec|rps|req\/s|users?|concurrent)\b/i.test(text);

  for (const rule of VAGUE_TERM_RULES) {
    const match = text.match(rule.pattern);
    if (!match) continue;

    // Contextual exceptions when concrete measurable values clarify the same phrase
    if (
      rule.category === "timeline" &&
      hasConcreteDeadline &&
      (rule.term === "fast" || rule.term === "quickly" || rule.term === "soon")
    ) {
      continue;
    }
    if (
      (rule.term === "fast" || rule.term === "scalable") &&
      hasConcretePerfMetric
    ) {
      continue;
    }
    if (
      rule.term === "clean" &&
      /\bclean[\s-]?(up|data|migration|architecture)\b/i.test(text) &&
      requirementCategory !== "design"
    ) {
      continue;
    }

    matches.push({
      term: rule.term,
      matchedText: match[0],
      category: rule.category,
      reason: rule.reason,
    });
  }

  return matches;
}

export interface DetectedExclusion {
  phrase: string;
  excludedSubject: string;
  start: number;
  end: number;
}

const EXCLUSION_PATTERNS: RegExp[] = [
  /\bno\s+([a-z0-9][a-z0-9\s/-]{1,45}?)(?=[.,;!\n]|$|\s+(?:needed|required|please|for\s+now))/gi,
  /\bwithout\s+(?:any\s+)?([a-z0-9][a-z0-9\s/-]{1,45}?)(?=[.,;!\n]|$)/gi,
  /\bexclude\s+([a-z0-9][a-z0-9\s/-]{1,45}?)(?=[.,;!\n]|$)/gi,
  /\b(?:do\s+not|don't|dont)\s+(?:need|want|include|add)\s+(?:any\s+|a\s+)?([a-z0-9][a-z0-9\s/-]{1,45}?)(?=[.,;!\n]|$)/gi,
  /\bskip\s+(?:the\s+)?([a-z0-9][a-z0-9\s/-]{1,45}?)(?=[.,;!\n]|$)/gi,
];

const FALSE_POSITIVE_NO_NOUNS = new Set([
  "problem",
  "worries",
  "rush",
  "idea",
  "doubt",
  "issue",
  "issues",
  "more",
  "matter",
]);

/**
 * Extracts explicit feature/scope exclusions directly from the client request.
 */
export function detectExplicitExclusions(
  originalRequest: string
): DetectedExclusion[] {
  const results: DetectedExclusion[] = [];
  const seen = new Set<string>();

  for (const pattern of EXCLUSION_PATTERNS) {
    pattern.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = pattern.exec(originalRequest)) !== null) {
      const subject = (m[1] ?? "").trim().replace(/\s+/g, " ");
      const firstWord = subject.toLowerCase().split(" ")[0] ?? "";
      if (!subject || subject.length < 3 || FALSE_POSITIVE_NO_NOUNS.has(firstWord)) {
        continue;
      }
      // Avoid matching "no later than" as a feature exclusion
      if (/^later\s+than\b/i.test(subject)) continue;

      const key = subject.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);

      results.push({
        phrase: m[0],
        excludedSubject: subject,
        start: m.index,
        end: m.index + m[0].length,
      });
    }
  }

  return results;
}

export function isSubjectExcluded(
  candidateText: string,
  exclusions: DetectedExclusion[]
): DetectedExclusion | undefined {
  const normalized = candidateText.toLowerCase();
  return exclusions.find((ex) => {
    const tokens = ex.excludedSubject
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length >= 3);
    if (tokens.length === 0) return false;
    return tokens.every((token) => normalized.includes(token));
  });
}
